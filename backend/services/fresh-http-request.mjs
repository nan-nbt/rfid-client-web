import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Sends a single HTTP request over a new socket. This is useful for operations
 * that happen after long idle periods or must not be replayed after a timeout.
 */
export function requestWithFreshConnection(input, options = {}) {
  const url = input instanceof URL ? input : new URL(input);
  const request = url.protocol === 'https:' ? httpsRequest : url.protocol === 'http:' ? httpRequest : null;
  if (!request) throw new Error(`Unsupported request protocol: ${url.protocol}`);

  const body = options.body === undefined ? null : String(options.body);
  const requestOptions = {
    method: options.method || 'GET',
    headers: options.headers,
    agent: false
  };

  return new Promise((resolve, reject) => {
    const outgoing = request(url, requestOptions, (incoming) => {
      const chunks = [];
      incoming.on('data', (chunk) => chunks.push(chunk));
      incoming.on('end', () => {
        const responseBody = Buffer.concat(chunks).toString('utf8');
        const response = {
          status: incoming.statusCode || 0,
          statusText: incoming.statusMessage || '',
          ok: (incoming.statusCode || 0) >= 200 && (incoming.statusCode || 0) < 300,
          text: async () => responseBody,
          json: async () => JSON.parse(responseBody)
        };
        resolve(response);
      });
      incoming.on('error', reject);
    });

    outgoing.setTimeout(REQUEST_TIMEOUT_MS, () => {
      const error = new Error(`Request timed out after ${REQUEST_TIMEOUT_MS} ms.`);
      error.code = 'ETIMEDOUT';
      outgoing.destroy(error);
    });
    outgoing.on('error', reject);
    if (body !== null) outgoing.write(body);
    outgoing.end();
  });
}

export function describeRequestError(error) {
  const code = error?.cause?.code || error?.code;
  const message = error?.cause?.message || error?.message || 'Unknown network error';
  return code && !message.includes(code) ? `${code}: ${message}` : message;
}
