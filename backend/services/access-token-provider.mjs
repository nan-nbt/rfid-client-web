import { describeRequestError, requestWithFreshConnection } from './fresh-http-request.mjs';

export class AccessTokenProvider {
  constructor(config, fetchImpl = requestWithFreshConnection) {
    this.config = config;
    this.fetch = fetchImpl;
    this.token = '';
    this.expiresAt = 0;
    this.pendingRequest = null;
  }

  async getToken() {
    if (this.token && Date.now() < this.expiresAt - 60_000) return this.token;
    if (this.pendingRequest) return this.pendingRequest;
    this.pendingRequest = this.requestToken();
    try { return await this.pendingRequest; }
    finally { this.pendingRequest = null; }
  }

  async requestToken() {
    const form = new URLSearchParams({
      grant_type: this.config.grantType,
      client_id: this.config.clientId,
      client_secret: this.config.clientSecret,
      scope: this.config.scope
    });
    let response;
    try {
      response = await this.fetch(this.config.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: form
      });
    } catch (error) {
      throw new Error(`IAM service-account token request failed: ${describeRequestError(error)}`, { cause: error });
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.access_token) {
      const reason = result.error_description || result.error || `IAM returned HTTP ${response.status}`;
      throw new Error(`IAM service-account token request rejected: ${reason}`);
    }
    this.token = result.access_token;
    this.expiresAt = Date.now() + Math.max(30, Number(result.expires_in || 300)) * 1000;
    return this.token;
  }
}
