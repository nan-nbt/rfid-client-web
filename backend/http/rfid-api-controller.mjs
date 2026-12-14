import { errorPayload, jsonResponse } from './http-helpers.mjs';

export class RfidApiController {
  constructor(client) { this.client = client; }

  isSameOrigin(req) {
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin') return false;
    if (!req.headers.origin) return true;
    try { return new URL(req.headers.origin).host === req.headers.host; }
    catch { return false; }
  }

  async handle(req, res, operation, requestUrl) {
    if (!this.isSameOrigin(req)) return jsonResponse(res, 403, errorPayload(403, 'Forbidden', 'Cross-origin requests are not allowed.'));
    const expectedMethods = this.client.expectedMethods(operation);
    if (!expectedMethods) return jsonResponse(res, 404, errorPayload(404, 'Not Found', 'Unknown RFID API operation.'));
    if (!expectedMethods.includes(req.method)) return jsonResponse(res, 405, errorPayload(405, 'Method Not Allowed', `${operation} requires ${expectedMethods.join(' or ')}.`));
    try {
      const { status, payload } = await this.client.request(operation, requestUrl.search, req.method);
      jsonResponse(res, status, payload);
    } catch (error) {
      jsonResponse(res, 502, errorPayload(502, 'Bad Gateway', error.message));
    }
  }
}
