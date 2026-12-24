import test from 'node:test';
import assert from 'node:assert/strict';
import { AppServer } from '../http/app-server.mjs';

function createResponse() {
  return {
    headers: {},
    statusCode: 0,
    writeHead(statusCode, headers = {}) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body) {
      this.body = body;
    }
  };
}

function createAppServer(basePath = '/') {
  const servedPaths = [];
  const staticController = {
    async handle(_req, res, pathname) {
      servedPaths.push(pathname);
      res.writeHead(200);
      res.end();
    },
    notFound() {}
  };
  const authController = {
    async handleRoute() { return false; },
    getUser() { return null; }
  };
  const server = new AppServer(
    { basePath, host: '127.0.0.1', port: 0 },
    { async handle() { throw new Error('Unauthenticated API request must not reach the API controller.'); } },
    staticController,
    authController,
    { async handle() { throw new Error('Unauthenticated request must not reach the barcode controller.'); } }
  );
  return { server, servedPaths };
}

test('serves only the login page assets and keeps the authenticated app routes private', async () => {
  const { server, servedPaths } = createAppServer();
  const rootResponse = createResponse();
  const assetResponse = createResponse();
  const workflowResponse = createResponse();

  try {
    await server.handle({ method: 'GET', url: '/' }, rootResponse);
    await server.handle({ method: 'GET', url: '/assets/app.js' }, assetResponse);
    await server.handle({ method: 'GET', url: '/js/main.js' }, workflowResponse);

    assert.deepEqual(servedPaths, ['/', '/assets/app.js']);
    assert.equal(rootResponse.statusCode, 200, 'the static controller serves the root login page');
    assert.equal(assetResponse.statusCode, 200, 'the static controller serves the bundled login-page asset');
    assert.equal(workflowResponse.statusCode, 302, 'workflow source requests go to the login endpoint');
    assert.equal(workflowResponse.headers.Location, '/auth/login');
  } finally {
    server.server.close();
  }
});

test('uses the configured base path when serving a public login page', async () => {
  const { server, servedPaths } = createAppServer('/rfid/');
  const response = createResponse();

  try {
    await server.handle({ method: 'GET', url: '/rfid/' }, response);

    assert.deepEqual(servedPaths, ['/']);
    assert.equal(response.statusCode, 200);
  } finally {
    server.server.close();
  }
});

test('keeps API routes protected when the browser is unauthenticated', async () => {
  const { server } = createAppServer();
  const response = createResponse();

  try {
    await server.handle({ method: 'GET', url: '/api/uhf/inventory', headers: {} }, response);

    assert.equal(response.statusCode, 401);
    assert.match(response.body, /Sign-in is required/);
  } finally {
    server.server.close();
  }
});
