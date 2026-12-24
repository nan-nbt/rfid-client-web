import test from 'node:test';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { OidcProviderClient } from '../services/oidc-provider-client.mjs';

const issuer = 'https://iam.example.test/realm';
const clientId = 'rfid-web';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'key-1', alg: 'RS256', use: 'sig' };
const metadata = {
  issuer, authorization_endpoint: 'https://iam.example.test/authorize', token_endpoint: 'https://iam.example.test/token',
  jwks_uri: 'https://iam.example.test/keys', userinfo_endpoint: 'https://iam.example.test/userinfo',
  end_session_endpoint: 'https://iam.example.test/logout', response_types_supported: ['code'], id_token_signing_alg_values_supported: ['RS256']
};
function token(claimOverrides = {}, signatureOverride) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'key-1', typ: 'JWT' })).toString('base64url');
  const claims = Buffer.from(JSON.stringify({
    iss: issuer, aud: clientId, sub: 'user-1', exp: Math.floor(Date.now() / 1000) + 300,
    iat: Math.floor(Date.now() / 1000), nonce: 'nonce-1', name: 'User', ...claimOverrides
  })).toString('base64url');
  const body = `${header}.${claims}`;
  const signature = createSign('RSA-SHA256').update(body).sign(privateKey).toString('base64url');
  return `${body}.${signatureOverride ?? signature}`;
}
function response(value, ok = true) { return { ok, json: async () => value }; }
function createMockClient() {
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push([String(url), options]);
    if (String(url).endsWith('/.well-known/openid-configuration')) return response(metadata);
    if (String(url) === metadata.jwks_uri) return response({ keys: [jwk] });
    if (String(url) === metadata.userinfo_endpoint) return response({ sub: 'user-1', email: 'user@example.test' });
    if (String(url) === metadata.token_endpoint) return response({ id_token: token(), access_token: 'access' });
    throw new Error(`Unexpected endpoint ${url}`);
  };
  return { client: new OidcProviderClient({ oidcIssuer: issuer, oidcClientId: clientId, oidcScopes: 'openid profile email', oidcRedirectUri: `${issuer}/callback` }, fetch), calls };
}

test('OIDC discovery is validated and cached while authorization requests use PKCE', async () => {
  const { client, calls } = createMockClient();
  const [one, two] = await Promise.all([client.getMetadata(), client.getMetadata()]);
  assert.equal(one, two);
  assert.equal(calls.length, 1);
  const request = await client.createAuthorizationRequest({ state: 'state', nonce: 'nonce', redirectUri: 'https://app.test/callback', prompt: 'login' });
  const url = new URL(request.url);
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('state'), 'state');
  assert.equal(url.searchParams.get('prompt'), 'login');
  assert.notEqual(url.searchParams.get('code_challenge'), request.verifier);
  assert.match(await client.createLogoutUrl('id-token'), /id_token_hint=id-token/);
});

test('OIDC ID token validates its signature and claims before returning the user profile', async () => {
  const { client, calls } = createMockClient();
  const result = await client.exchangeCode('auth-code', 'verifier', 'nonce-1');
  assert.equal(result.claims.sub, 'user-1');
  assert.equal(result.profile.email, 'user@example.test');
  assert.equal(result.idToken.split('.').length, 3);
  const tokenCall = calls.find(([, options]) => options.method === 'POST');
  assert.equal(tokenCall[0], metadata.token_endpoint);
  assert.equal(new URLSearchParams(tokenCall[1].body).get('code_verifier'), 'verifier');
  assert.equal(calls.filter(([url]) => url === metadata.jwks_uri).length, 1);
  await assert.rejects(client.validateIdToken(`${result.idToken.split('.').slice(0, 2).join('.')}.invalid`, 'nonce-1'), /signature is invalid/);
});

test('OIDC rejects invalid discovery, nonce, audience, and mismatched user profile', async () => {
  const badDiscovery = new OidcProviderClient({ oidcIssuer: issuer }, async () => response({ ...metadata, issuer: 'https://attacker.test' }));
  await assert.rejects(badDiscovery.getMetadata(), /Could not load trusted OpenID Connect metadata/);
  const { client } = createMockClient();
  await assert.rejects(client.validateIdToken('invalid', 'nonce-1'), /invalid ID token/);
  await assert.rejects(client.validateIdToken(token({ aud: 'wrong-client' }), 'nonce-1'), /issuer or audience is invalid/);
  await assert.rejects(client.validateIdToken(token(), 'wrong-nonce'), /subject or nonce is invalid/);
  await assert.rejects(client.fetchUserInfo(metadata, 'access', 'other-user'), /does not match the signed-in user/);
});

test('OIDC refreshes keys for key rotation and rejects unsupported algorithm and token claims', async () => {
  const { client, calls } = createMockClient();
  const valid = token();
  const [header, claims, signature] = valid.split('.');
  await client.validateIdToken(valid, 'nonce-1');
  client.keys = [{ ...jwk, kid: 'old-key' }];
  const rotatedHeader = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'new-key', typ: 'JWT' })).toString('base64url');
  const rotated = `${rotatedHeader}.${claims}.${signature}`;
  await assert.rejects(client.validateIdToken(rotated, 'nonce-1'), /signing key is not trusted/);
  assert.equal(calls.filter(([url]) => url === metadata.jwks_uri).length, 2);
  const unsupportedHeader = Buffer.from(JSON.stringify({ alg: 'none', kid: 'key-1' })).toString('base64url');
  await assert.rejects(client.validateIdToken(`${unsupportedHeader}.${claims}.${signature}`, 'nonce-1'), /unsupported signing algorithm/);
  await assert.rejects(client.validateIdToken(token({ aud: ['rfid-web', 'another-client'] }), 'nonce-1'), /authorized party is invalid/);
  await assert.rejects(client.validateIdToken(token({ exp: Math.floor(Date.now() / 1000) - 100 }), 'nonce-1'), /expired or not yet valid/);
});

test('OIDC rejects invalid logout, signing key response, and UserInfo responses', async () => {
  const noLogout = new OidcProviderClient({ oidcIssuer: issuer, oidcClientId: clientId, oidcRedirectUri: 'https://app.test/' }, async () => response({ ...metadata, end_session_endpoint: undefined }));
  await assert.rejects(noLogout.createLogoutUrl('token'), /does not publish an OIDC logout endpoint/);
  const httpLogout = new OidcProviderClient({ oidcIssuer: issuer, oidcClientId: clientId, oidcRedirectUri: 'https://app.test/' }, async () => response({ ...metadata, end_session_endpoint: 'http://iam.example.test/logout' }));
  await assert.rejects(httpLogout.createLogoutUrl('token'), /logout endpoint must use HTTPS/);
  const missingKeys = new OidcProviderClient({ oidcIssuer: issuer, oidcClientId: clientId }, async (url) => url === `${issuer}/.well-known/openid-configuration` ? response(metadata) : response({}, false));
  await assert.rejects(missingKeys.getSigningKeys(), /Could not retrieve trusted identity provider signing keys/);
  const unusableProfile = new OidcProviderClient({ oidcIssuer: issuer }, async () => response([], true));
  await assert.rejects(unusableProfile.fetchUserInfo(metadata, 'access', 'user-1'), /Could not retrieve the signed-in user profile/);
});
