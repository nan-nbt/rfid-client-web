import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { errorPayload, jsonResponse } from './http-helpers.mjs';
import { createLogger } from '../services/logger.mjs';

const CONTENT_TYPES = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2']
]);

export class StaticFileController {
  constructor(frontendRoot, logger = createLogger()) {
    this.frontendRoot = resolve(frontendRoot);
    this.logger = logger;
    if (!existsSync(resolve(this.frontendRoot, 'index.html'))) {
      throw new Error('Built frontend files are missing. Run npm run build before starting the server.');
    }
  }

  async handle(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return jsonResponse(res, 404, errorPayload(404, 'Not Found', 'Not found.'));
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      return this.notFound(res);
    }

    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const filePath = resolve(this.frontendRoot, relativePath);
    const pathFromRoot = relative(this.frontendRoot, filePath);
    if (!pathFromRoot || pathFromRoot === '.' || pathFromRoot.startsWith(`..${sep}`) || pathFromRoot === '..' || isAbsolute(pathFromRoot)) {
      return this.notFound(res);
    }

    let content;
    try {
      content = await readFile(filePath);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error.code === 'EISDIR') return this.notFound(res);
      this.logger.error(`Could not read frontend asset ${pathFromRoot}: ${error.message}`);
      return jsonResponse(res, 500, errorPayload(500, 'Internal Server Error', 'Unable to load app asset.'));
    }

    const extension = extname(filePath).toLowerCase();
    const contentType = CONTENT_TYPES.get(extension) || 'application/octet-stream';
    const cacheControl = this.isHashedAsset(pathFromRoot)
      ? 'public, max-age=31536000, immutable'
      : 'private, no-store';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : content);
  }

  isHashedAsset(pathname) {
    return pathname.startsWith(`assets${sep}`) && /[.-][\w-]{8,}\./.test(pathname);
  }

  notFound(res) {
    res.writeHead(404, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end('Not found');
  }
}
