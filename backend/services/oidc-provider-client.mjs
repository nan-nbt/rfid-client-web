import { constants, createHash, createPublicKey, randomBytes, verify } from 'node:crypto';

const supportedAlgorithms = new Map([
  ['RS256', { digest: 'RSA-SHA256', keyType: 'RSA' }],
  ['PS256', { digest: 'sha256', keyType: 'RSA', padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST }],
  ['ES256', { digest: 'sha256', keyType: 'EC', dsaEncoding: 'ieee-p1363' }],
  ['EdDSA', { digest: null, keyType: 'OKP' }]
]);

function decodeJson(value) { return JSON.parse(Buffer.from(value, 'base64url').toString('utf8')); }

export class OidcProviderClient {
  constructor(config, fetchImpl = fetch) {
    this.config = config;
    this.fetch = fetchImpl;
    this.metadata = null;
    this.discoveryPromise = null;
    this.keys = null;
    this.keysFetchedAt = 0;
  }

  async createAuthorizationRequest({ state, nonce, redirectUri, prompt }) {
    const metadata = await this.getMetadata();
    const verifier = cryptoRandomVerifier();
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = new URL(metadata.authorization_endpoint);
    url.search = new URLSearchParams({
      client_id: this.config.oidcClientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: this.config.oidcScopes,
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(prompt ? { prompt } : {})
    }).toString();
    return { url: url.toString(), verifier };
  }

  async exchangeCode(code, verifier, nonce) {
    const metadata = await this.getMetadata();
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: this.config.oidcClientId,
      code,
      redirect_uri: this.config.oidcRedirectUri,
      code_verifier: verifier
    });
    const response = await this.fetch(metadata.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body,
      redirect: 'error'
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.id_token !== 'string') {
      throw new Error('The identity provider did not return a valid sign-in response.');
    }
    const claims = await this.validateIdToken(result.id_token, nonce);
    const userInfo = await this.fetchUserInfo(metadata, result.access_token, claims.sub);
    const protocolClaims = new Set(['iss', 'aud', 'exp', 'iat', 'auth_time', 'nonce', 'azp', 'at_hash', 'c_hash', 'sid']);
    const idTokenProfile = Object.fromEntries(Object.entries(claims).filter(([key]) => !protocolClaims.has(key)));
    const profile = { ...idTokenProfile, ...userInfo };
    return { claims, idToken: result.id_token, profile };
  }

  async fetchUserInfo(metadata, accessToken, expectedSubject) {
    const userInfoEndpoint = this.config.oidcUserInfoEndpoint || metadata.userinfo_endpoint;
    if (!userInfoEndpoint || typeof accessToken !== 'string' || !accessToken) {
      throw new Error('The identity provider did not provide a UserInfo endpoint or access token.');
    }
    const response = await this.fetch(userInfoEndpoint, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      redirect: 'error'
    });
    const profile = await response.json().catch(() => null);
    if (!response.ok || !profile || typeof profile !== 'object' || Array.isArray(profile)) {
      throw new Error('Could not retrieve the signed-in user profile from the identity provider.');
    }
    if (profile.sub !== expectedSubject) throw new Error('The identity provider profile does not match the signed-in user.');
    return profile;
  }

  async createLogoutUrl(idToken) {
    const metadata = await this.getMetadata();
    if (!metadata.end_session_endpoint) throw new Error('The identity provider does not publish an OIDC logout endpoint.');
    const endpoint = new URL(metadata.end_session_endpoint);
    if (endpoint.protocol !== 'https:') throw new Error('The identity provider logout endpoint must use HTTPS.');
    endpoint.search = new URLSearchParams({
      id_token_hint: idToken,
      client_id: this.config.oidcClientId,
      post_logout_redirect_uri: this.config.oidcRedirectUri
    }).toString();
    return endpoint.toString();
  }

  async validateIdToken(token, expectedNonce) {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('The identity provider returned an invalid ID token.');
    let header;
    let claims;
    try { header = decodeJson(parts[0]); claims = decodeJson(parts[1]); }
    catch { throw new Error('The identity provider returned an invalid ID token.'); }

    const algorithm = supportedAlgorithms.get(header.alg);
    if (!algorithm || typeof header.kid !== 'string' || (header.typ && header.typ.toUpperCase() !== 'JWT') || header.crit?.length || header.b64 === false) {
      throw new Error('The ID token uses an unsupported signing algorithm.');
    }
    const metadata = await this.getMetadata();
    if (Array.isArray(metadata.id_token_signing_alg_values_supported) && !metadata.id_token_signing_alg_values_supported.includes(header.alg)) {
      throw new Error('The ID token uses an unsupported signing algorithm.');
    }
    const key = await this.findSigningKey(header.kid, header.alg);
    if (!key || key.kty !== algorithm.keyType || (key.use && key.use !== 'sig') || (key.alg && key.alg !== header.alg)) {
      throw new Error('The ID token signing key is not trusted.');
    }
    if ((header.alg === 'ES256' && key.crv !== 'P-256') || (header.alg === 'EdDSA' && key.crv !== 'Ed25519')) {
      throw new Error('The ID token signing key curve is not supported.');
    }
    let signatureValid = false;
    try {
      const publicKey = createPublicKey({ key, format: 'jwk' });
      const options = { key: publicKey };
      if (algorithm.padding) options.padding = algorithm.padding;
      if (algorithm.saltLength) options.saltLength = algorithm.saltLength;
      if (algorithm.dsaEncoding) options.dsaEncoding = algorithm.dsaEncoding;
      signatureValid = verify(algorithm.digest, Buffer.from(`${parts[0]}.${parts[1]}`), options, Buffer.from(parts[2], 'base64url'));
    } catch { signatureValid = false; }
    if (!signatureValid) throw new Error('The ID token signature is invalid.');

    const now = Math.floor(Date.now() / 1000);
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== this.config.oidcIssuer || !audience.includes(this.config.oidcClientId)) throw new Error('The ID token issuer or audience is invalid.');
    if (claims.azp && claims.azp !== this.config.oidcClientId) throw new Error('The ID token authorized party is invalid.');
    if (audience.length > 1 && claims.azp !== this.config.oidcClientId) throw new Error('The ID token authorized party is invalid.');
    if (!Number.isFinite(claims.exp) || claims.exp < now - 30 || !Number.isFinite(claims.iat) || claims.iat > now + 30 || (Number.isFinite(claims.nbf) && claims.nbf > now + 30)) throw new Error('The ID token is expired or not yet valid.');
    if (typeof claims.sub !== 'string' || !claims.sub || claims.nonce !== expectedNonce) throw new Error('The ID token subject or nonce is invalid.');
    return claims;
  }

  async findSigningKey(kid, algorithm) {
    let keys = await this.getSigningKeys();
    let key = keys.find((item) => item.kid === kid && (!item.alg || item.alg === algorithm));
    if (!key) {
      this.keys = null;
      keys = await this.getSigningKeys();
      key = keys.find((item) => item.kid === kid && (!item.alg || item.alg === algorithm));
    }
    return key;
  }

  async getSigningKeys() {
    if (this.keys && Date.now() - this.keysFetchedAt < 5 * 60 * 1000) return this.keys;
    const metadata = await this.getMetadata();
    const response = await this.fetch(metadata.jwks_uri, { headers: { Accept: 'application/json' }, redirect: 'error' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(result.keys)) throw new Error('Could not retrieve trusted identity provider signing keys.');
    this.keys = result.keys;
    this.keysFetchedAt = Date.now();
    return this.keys;
  }

  async getMetadata() {
    if (this.metadata) return this.metadata;
    if (!this.discoveryPromise) this.discoveryPromise = this.loadMetadata();
    try { this.metadata = await this.discoveryPromise; return this.metadata; }
    finally { this.discoveryPromise = null; }
  }

  async loadMetadata() {
    const issuer = this.config.oidcIssuer.replace(/\/$/, '');
    const response = await this.fetch(`${issuer}/.well-known/openid-configuration`, { headers: { Accept: 'application/json' }, redirect: 'error' });
    const metadata = await response.json().catch(() => ({}));
    if (!response.ok || metadata.issuer !== this.config.oidcIssuer) throw new Error('Could not load trusted OpenID Connect metadata for the configured issuer.');
    for (const field of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) {
      let endpoint;
      try { endpoint = new URL(metadata[field]); } catch { throw new Error(`The identity provider metadata is missing a valid ${field}.`); }
      if (endpoint.protocol !== 'https:') throw new Error(`The identity provider ${field} must use HTTPS.`);
    }
    if (!this.config.oidcUserInfoEndpoint && metadata.userinfo_endpoint) {
      let userInfoEndpoint;
      try { userInfoEndpoint = new URL(metadata.userinfo_endpoint); }
      catch { throw new Error('The identity provider metadata contains an invalid UserInfo endpoint.'); }
      if (userInfoEndpoint.protocol !== 'https:') throw new Error('The identity provider UserInfo endpoint must use HTTPS.');
    }
    if (!metadata.response_types_supported?.includes('code')) throw new Error('The identity provider does not support the authorization code flow.');
    return metadata;
  }
}

function cryptoRandomVerifier() {
  return randomBytes(32).toString('base64url');
}
