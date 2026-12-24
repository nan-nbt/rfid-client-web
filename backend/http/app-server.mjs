import { createServer } from 'node:http';
import { errorPayload, jsonResponse } from './http-helpers.mjs';
import { createLogger } from '../services/logger.mjs';

export class AppServer {
  constructor(config, apiController, staticController, authController, barcodeController, logger = createLogger()) {
    this.config = config;
    this.apiController = apiController;
    this.staticController = staticController;
    this.authController = authController;
    this.barcodeController = barcodeController;
    this.logger = logger;
    this.server = createServer((req, res) => this.handle(req, res));
  }

  async handle(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const routeUrl = this.createApplicationUrl(url);
      if (!routeUrl) {
        if (this.config.basePath !== '/' && url.pathname === this.config.basePath.slice(0, -1)) {
          res.writeHead(308, { Location: this.config.basePath, 'Cache-Control': 'no-store' });
          return res.end();
        }
        return this.staticController.notFound(res);
      }

      const apiMatch = routeUrl.pathname.match(/^\/api\/uhf\/([a-z]+)$/);
      const barcodeInformation = routeUrl.pathname === '/api/barcode-information';
      if (await this.authController.handleRoute(req, res, routeUrl)) return;
      if (req.method === 'GET' && routeUrl.pathname === '/' && ['code', 'state', 'error'].some((key) => routeUrl.searchParams.has(key))) {
        return await this.authController.handleCallback(req, res, routeUrl);
      }
      if (!this.authController.getUser(req)) {
        if (apiMatch || barcodeInformation) return jsonResponse(res, 401, errorPayload(401, 'Unauthorized', 'Sign-in is required.'));
        if (req.method === 'GET' || req.method === 'HEAD') {
          if (routeUrl.pathname === '/' || routeUrl.pathname === '/favicon.ico' || routeUrl.pathname.startsWith('/assets/')) {
            return await this.staticController.handle(req, res, routeUrl.pathname);
          }
          res.writeHead(302, { Location: `${this.config.basePath}auth/login`, 'Cache-Control': 'no-store' });
          return res.end();
        }
        return jsonResponse(res, 401, errorPayload(401, 'Unauthorized', 'Sign-in is required.'));
      }
      if (apiMatch) return await this.apiController.handle(req, res, apiMatch[1], routeUrl);
      if (barcodeInformation) return await this.barcodeController.handle(req, res, routeUrl);
      await this.staticController.handle(req, res, routeUrl.pathname);
    } catch (error) {
      this.logger.error(`Request handling failed: ${error.message}`);
      if (!res.headersSent) jsonResponse(res, 500, { success: false, status_code: 500, message: 'Internal Server Error' });
      else res.end();
    }
  }

  createApplicationUrl(url) {
    const { basePath } = this.config;
    if (basePath === '/') return url;
    if (!url.pathname.startsWith(basePath)) return null;

    const routeUrl = new URL(url);
    routeUrl.pathname = `/${url.pathname.slice(basePath.length)}`;
    return routeUrl;
  }

  listen() {
    this.server.listen(this.config.port, this.config.host, () => {
      this.logger.info(`RFID Client Web listening on http://${this.config.host}:${this.config.port}`);
    });
    return this.server;
  }
}
