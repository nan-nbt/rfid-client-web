import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('../../', import.meta.url)));

export class AppConfig {
  static loadEnvFile(path = resolve(projectRoot, '.env')) {
    if (!existsSync(path)) return;
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]] !== undefined) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  }

  static fromEnvironment() {
    AppConfig.loadEnvFile();
    const config = new AppConfig({
      projectRoot,
      frontendRoot: resolve(projectRoot, 'frontend', 'dist'),
      apiBase: process.env.RFID_API_BASE_URL,
      tokenUrl: process.env.IAM_TOKEN_URL,
      clientId: process.env.IAM_CLIENT_ID,
      clientSecret: process.env.IAM_CLIENT_SECRET,
      grantType: process.env.IAM_GRANT_TYPE || 'client_credentials',
      scope: process.env.IAM_SCOPE || 'email profile',
      port: Number(process.env.PORT || 8080),
      host: process.env.HOST || '127.0.0.1',
      basePath: process.env.APP_BASE_PATH || '/',
      oidcIssuer: process.env.OIDC_ISSUER,
      oidcClientId: process.env.OIDC_CLIENT_ID,
      oidcRedirectUri: process.env.OIDC_REDIRECT_URI,
      oidcUserInfoEndpoint: process.env.OIDC_USERINFO_ENDPOINT,
      oidcScopes: process.env.OIDC_SCOPES || 'openid profile email',
      oidcSessionTtlSeconds: Number(process.env.OIDC_SESSION_TTL_SECONDS || 28800),
      oidcCookieName: process.env.OIDC_COOKIE_NAME || 'rfid_session',
      oidcCookieSecure: process.env.OIDC_COOKIE_SECURE === 'true'
    });
    config.validate();
    config.apiBase = config.apiBase.replace(/\/$/, '');
    return config;
  }

  constructor(values) { Object.assign(this, values); }

  validate() {
    const required = ['apiBase', 'tokenUrl', 'clientId', 'clientSecret', 'oidcIssuer', 'oidcClientId', 'oidcRedirectUri'];
    const missing = required.filter((key) => !this[key]);
    if (missing.length) throw new Error(`Missing server configuration: ${missing.join(', ')}. Copy .env.example to .env and configure it.`);
    let issuer;
    let redirectUri;
    try { issuer = new URL(this.oidcIssuer); redirectUri = new URL(this.oidcRedirectUri); }
    catch { throw new Error('OIDC_ISSUER and OIDC_REDIRECT_URI must be valid absolute URLs.'); }
    if (!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(this.basePath)) {
      throw new Error('APP_BASE_PATH must be / or a slash-delimited path ending with /, such as /rfid-client-web/.');
    }
    if (issuer.protocol !== 'https:') throw new Error('OIDC_ISSUER must use HTTPS.');
    if (this.oidcUserInfoEndpoint) {
      let userInfoEndpoint;
      try { userInfoEndpoint = new URL(this.oidcUserInfoEndpoint); }
      catch { throw new Error('OIDC_USERINFO_ENDPOINT must be a valid absolute URL.'); }
      if (userInfoEndpoint.protocol !== 'https:') throw new Error('OIDC_USERINFO_ENDPOINT must use HTTPS.');
    }
    if (!['http:', 'https:'].includes(redirectUri.protocol) || redirectUri.search || redirectUri.hash || redirectUri.pathname !== this.basePath) {
      throw new Error('OIDC_REDIRECT_URI must use APP_BASE_PATH and must not contain a query or fragment.');
    }
    if (!this.oidcScopes.split(/\s+/).includes('openid')) throw new Error('OIDC_SCOPES must include openid.');
    if (!Number.isInteger(this.oidcSessionTtlSeconds) || this.oidcSessionTtlSeconds < 60 || this.oidcSessionTtlSeconds > 86400) {
      throw new Error('OIDC_SESSION_TTL_SECONDS must be from 60 to 86400.');
    }
    if (!/^[A-Za-z0-9_-]+$/.test(this.oidcCookieName)) throw new Error('OIDC_COOKIE_NAME contains unsupported characters.');
  }
}
