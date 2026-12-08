import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { errorPayload, jsonResponse } from './http-helpers.mjs';

export class StaticFileController {
  constructor(frontendRoot) {
    this.frontendRoot = frontendRoot;
    this.assets = new Map([
      ['/', ['index.html', 'text/html; charset=utf-8']],
      ['/index.html', ['index.html', 'text/html; charset=utf-8']],
      ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
      ['/js/app.js', ['js/app.js', 'text/javascript; charset=utf-8']],
      ['/js/api-client.js', ['js/api-client.js', 'text/javascript; charset=utf-8']],
      ['/js/activity-log.js', ['js/activity-log.js', 'text/javascript; charset=utf-8']],
      ['/js/html-utils.js', ['js/html-utils.js', 'text/javascript; charset=utf-8']],
      ['/js/menu-tabs.js', ['js/menu-tabs.js', 'text/javascript; charset=utf-8']],
      ['/js/profile-menu.js', ['js/profile-menu.js', 'text/javascript; charset=utf-8']],
      ['/js/theme-manager.js', ['js/theme-manager.js', 'text/javascript; charset=utf-8']],
      ['/favicon.ico', ['favicon.ico', 'image/x-icon']]
    ]);
  }

  async handle(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return jsonResponse(res, 404, errorPayload(404, 'Not Found', 'Not found.'));
    const asset = this.assets.get(pathname);
    if (!asset) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
      return res.end('Not found');
    }
    try {
      const content = await readFile(resolve(this.frontendRoot, asset[0]));
      res.writeHead(200, { 'Content-Type': asset[1], 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Unable to load app asset.');
    }
  }
}
