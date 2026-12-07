import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const envFile = resolve(root, '.env');

function loadEnvFile() {
  if (!existsSync(envFile)) return;
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith('#') || process.env[match[1]] !== undefined) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value;
  }
}

loadEnvFile();

const config = {
  apiBase: process.env.RFID_API_BASE_URL,
  tokenUrl: process.env.IAM_TOKEN_URL,
  clientId: process.env.IAM_CLIENT_ID,
  clientSecret: process.env.IAM_CLIENT_SECRET,
  grantType: process.env.IAM_GRANT_TYPE || 'client_credentials',
  scope: process.env.IAM_SCOPE || 'email profile',
  port: Number(process.env.PORT || 8080)
};

const requiredSettings = ['apiBase', 'tokenUrl', 'clientId', 'clientSecret'];
const missingSettings = requiredSettings.filter((key) => !config[key]);
if (missingSettings.length) {
  console.error(`Missing server configuration: ${missingSettings.join(', ')}. Copy .env.example to .env and configure it.`);
  process.exit(1);
}

config.apiBase = config.apiBase.replace(/\/$/, '');
let cachedToken = '';
let tokenExpiresAt = 0;
let tokenPromise = null;

const operations = new Map([
  ['connect', 'GET'], ['disconnect', 'GET'], ['power', 'POST'], ['inventory', 'GET'],
  ['write', 'POST'], ['mask', 'POST'], ['unmask', 'POST'], ['designate', 'POST']
]);
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/favicon.ico', ['favicon.ico', 'image/x-icon']]
]);

function jsonResponse(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(payload));
}

async function getAccessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) return cachedToken;
  if (tokenPromise) return tokenPromise;
  tokenPromise = (async () => {
    const form = new URLSearchParams({
      grant_type: config.grantType,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: config.scope
    });
    const response = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.access_token) {
      const message = result.error_description || result.error || `IAM returned HTTP ${response.status}`;
      throw new Error(String(message));
    }
    cachedToken = result.access_token;
    const expiresIn = Number(result.expires_in || 300);
    tokenExpiresAt = Date.now() + Math.max(30, expiresIn) * 1000;
    return cachedToken;
  })();
  try {
    return await tokenPromise;
  } finally {
    tokenPromise = null;
  }
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    const host = req.headers.host;
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

async function handleApi(req, res, operation) {
  if (!sameOrigin(req)) {
    jsonResponse(res, 403, { success: false, status_code: 403, message: 'Forbidden', error: { message: 'Cross-origin requests are not allowed.' } });
    return;
  }
  const expectedMethod = operations.get(operation);
  if (!expectedMethod) {
    jsonResponse(res, 404, { success: false, status_code: 404, message: 'Not Found', error: { message: 'Unknown RFID API operation.' } });
    return;
  }
  if (req.method !== expectedMethod) {
    jsonResponse(res, 405, { success: false, status_code: 405, message: 'Method Not Allowed', error: { message: `${operation} requires ${expectedMethod}.` } });
    return;
  }

  try {
    const accessToken = await getAccessToken();
    const upstreamUrl = new URL(`${config.apiBase}/api/uhf/${operation}`);
    upstreamUrl.search = new URL(req.url, 'http://localhost').search;
    const upstream = await fetch(upstreamUrl, {
      method: expectedMethod,
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
    });
    const raw = await upstream.text();
    let payload;
    try { payload = JSON.parse(raw); }
    catch { payload = { success: false, status_code: upstream.status, message: 'Invalid API response', error: { message: raw.slice(0, 500) || 'The RFID API returned a non-JSON response.' } }; }
    res.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(payload));
  } catch (error) {
    jsonResponse(res, 502, { success: false, status_code: 502, message: 'Bad Gateway', error: { message: `Authentication or RFID API request failed: ${error.message}` } });
  }
}

async function handleRequest(req, res) {
  const requestUrl = new URL(req.url, 'http://localhost');
  const apiMatch = requestUrl.pathname.match(/^\/api\/uhf\/([a-z]+)$/);
  if (apiMatch) {
    await handleApi(req, res, apiMatch[1]);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    jsonResponse(res, 404, { success: false, status_code: 404, message: 'Not Found', error: { message: 'Not found.' } });
    return;
  }
  const asset = assets.get(requestUrl.pathname);
  if (!asset) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    res.end('Not found');
    return;
  }
  const filePath = resolve(root, asset[0]);
  try {
    const content = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': asset[1], 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : content);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Unable to load app asset.');
  }
}

const server = createServer((req, res) => {
  handleRequest(req, res).catch((error) => {
    console.error(`Request handling failed: ${error.message}`);
    if (!res.headersSent) jsonResponse(res, 500, { success: false, status_code: 500, message: 'Internal Server Error' });
    else res.end();
  });
});

server.listen(config.port, '127.0.0.1', () => {
  console.log(`RFID client demo listening on http://127.0.0.1:${config.port}`);
});
