import { randomBytes } from 'node:crypto';
import { errorPayload, jsonResponse } from './http-helpers.mjs';
import { createLogger } from '../services/logger.mjs';

export class AuthController {
  constructor(config, provider, sessionStore, logger = createLogger()) {
    this.config = config;
    this.provider = provider;
    this.sessionStore = sessionStore;
    this.logger = logger;
    this.cookieName = config.oidcCookieName;
  }

  getUser(req) {
    const session = this.sessionStore.getSession(this.readSessionId(req));
    return session?.user || null;
  }

  async handleRoute(req, res, url) {
    if (url.pathname === '/auth/login') { await this.handleLogin(req, res, url); return true; }
    if (url.pathname === '/auth/me') { this.handleCurrentUser(req, res); return true; }
    if (url.pathname === '/auth/logout') { await this.handleLogout(req, res); return true; }
    return false;
  }

  async handleLogin(req, res, url) {
    if (req.method !== 'GET') return this.methodNotAllowed(res);
    if (this.getUser(req)) return this.redirect(res, this.config.basePath);
    await this.beginLogin(res, url.searchParams.get('prompt') === 'login' ? 'login' : '');
  }

  async beginLogin(res, prompt) {
    try {
      const state = randomBytes(32).toString('base64url');
      const nonce = randomBytes(32).toString('base64url');
      const browserBinding = randomBytes(32).toString('base64url');
      const request = await this.provider.createAuthorizationRequest({
        state, nonce, redirectUri: this.config.oidcRedirectUri, prompt
      });
      this.sessionStore.createTransaction({ state, nonce, verifier: request.verifier, browserBinding });
      this.appendCookie(res, this.transactionCookie(state, browserBinding));
      this.redirect(res, request.url);
    } catch (error) {
      this.logger.error(`Could not start Keycloak sign-in: ${error.message}`);
      this.writeSignInError(res);
    }
  }

  async handleCallback(req, res, url) {
    if (req.method !== 'GET') return this.methodNotAllowed(res);
    const state = url.searchParams.get('state');
    const transaction = this.sessionStore.consumeTransaction(state);
    if (!transaction) return this.writeSignInError(res);
    const bindingCookie = this.transactionCookieName(state);
    const browserBinding = this.readCookie(req, bindingCookie);
    const clearBindingCookie = this.transactionCookie(state, '', true);
    if (!browserBinding || browserBinding !== transaction.browserBinding) {
      res.setHeader('Set-Cookie', clearBindingCookie);
      return this.writeSignInError(res);
    }
    res.setHeader('Set-Cookie', clearBindingCookie);
    if (url.searchParams.has('error') || !url.searchParams.get('code')) return this.writeSignInError(res);

    try {
      const { claims, idToken, profile } = await this.provider.exchangeCode(url.searchParams.get('code'), transaction.verifier, transaction.nonce);
      const user = {
        id: claims.sub,
        name: claims.name || claims.preferred_username || claims.email || claims.sub,
        email: claims.email || '',
        username: claims.preferred_username || ''
      };
      const sessionId = this.sessionStore.createSession(user, idToken, profile);
      res.setHeader('Set-Cookie', [this.sessionCookie(sessionId), clearBindingCookie]);
      this.redirect(res, this.config.basePath);
    } catch (error) {
      this.logger.error(`Keycloak sign-in failed: ${error.message}`);
      this.writeSignInError(res);
    }
  }

  handleCurrentUser(req, res) {
    if (req.method !== 'GET') return this.methodNotAllowed(res);
    const session = this.sessionStore.getSession(this.readSessionId(req));
    if (!session) return jsonResponse(res, 401, errorPayload(401, 'Unauthorized', 'Sign-in is required.'));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify({ user: session.user, profile: session.profile }));
  }

  async handleLogout(req, res) {
    if (req.method !== 'POST') return this.methodNotAllowed(res);
    if (!this.isSameOrigin(req)) return jsonResponse(res, 403, errorPayload(403, 'Forbidden', 'Cross-origin requests are not allowed.'));
    const sessionId = this.readSessionId(req);
    const session = this.sessionStore.getSession(sessionId);
    this.sessionStore.deleteSession(sessionId);
    this.appendCookie(res, this.sessionCookie('', true));
    if (!session?.idToken) return this.redirect(res, this.config.basePath);
    try {
      const logoutUrl = await this.provider.createLogoutUrl(session.idToken);
      this.redirect(res, logoutUrl);
    } catch (error) {
      this.logger.error(`Could not end the Keycloak session: ${error.message}`);
      this.redirect(res, this.config.basePath);
    }
  }

  isSameOrigin(req) {
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin') return false;
    if (!req.headers.origin) return true;
    try { return new URL(req.headers.origin).host === req.headers.host; }
    catch { return false; }
  }

  readSessionId(req) {
    return this.readCookie(req, this.cookieName);
  }

  readCookie(req, name) {
    for (const cookie of (req.headers.cookie || '').split(';')) {
      const separator = cookie.indexOf('=');
      if (separator >= 0 && cookie.slice(0, separator).trim() === name) return cookie.slice(separator + 1).trim();
    }
    return '';
  }

  sessionCookie(value, clear = false) {
    const maxAge = clear ? 0 : this.config.oidcSessionTtlSeconds;
    return `${this.cookieName}=${value}; Path=${this.config.basePath}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${this.config.oidcCookieSecure ? '; Secure' : ''}`;
  }

  transactionCookieName(state) { return `rfid_oidc_${state}`; }

  transactionCookie(state, value, clear = false) {
    const maxAge = clear ? 0 : 600;
    return `${this.transactionCookieName(state)}=${value}; Path=${this.config.basePath}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${this.config.oidcCookieSecure ? '; Secure' : ''}`;
  }

  appendCookie(res, cookie) {
    const current = res.getHeader('Set-Cookie');
    if (!current) res.setHeader('Set-Cookie', cookie);
    else res.setHeader('Set-Cookie', [...(Array.isArray(current) ? current : [current]), cookie]);
  }

  redirect(res, location) {
    res.writeHead(303, { Location: location, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end();
  }

  methodNotAllowed(res) {
    jsonResponse(res, 405, errorPayload(405, 'Method Not Allowed'));
  }

  writeSignInError(res) {
    res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign-in failed</title><body><main><h1>Sign-in failed</h1><p>Keycloak sign-in could not be completed.</p><a href="${this.config.basePath}auth/login">Try again</a></main></body></html>`);
  }
}
