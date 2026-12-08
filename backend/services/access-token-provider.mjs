export class AccessTokenProvider {
  constructor(config, fetchImpl = fetch) {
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
    const response = await this.fetch(this.config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.access_token) {
      throw new Error(String(result.error_description || result.error || `IAM returned HTTP ${response.status}`));
    }
    this.token = result.access_token;
    this.expiresAt = Date.now() + Math.max(30, Number(result.expires_in || 300)) * 1000;
    return this.token;
  }
}
