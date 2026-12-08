import { createServer } from 'node:http';
import { jsonResponse } from './http-helpers.mjs';

export class AppServer {
  constructor(config, apiController, staticController) {
    this.config = config;
    this.apiController = apiController;
    this.staticController = staticController;
    this.server = createServer((req, res) => this.handle(req, res));
  }

  async handle(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const apiMatch = url.pathname.match(/^\/api\/uhf\/([a-z]+)$/);
      if (apiMatch) return await this.apiController.handle(req, res, apiMatch[1], url);
      await this.staticController.handle(req, res, url.pathname);
    } catch (error) {
      console.error(`Request handling failed: ${error.message}`);
      if (!res.headersSent) jsonResponse(res, 500, { success: false, status_code: 500, message: 'Internal Server Error' });
      else res.end();
    }
  }

  listen() {
    this.server.listen(this.config.port, '127.0.0.1', () => {
      console.log(`RFID client demo listening on http://127.0.0.1:${this.config.port}`);
    });
    return this.server;
  }
}
