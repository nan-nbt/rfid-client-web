import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('../../', import.meta.url)));

export class AppConfig {
  static loadEnvFile(path = resolve(projectRoot, '.env')) {
    if (!existsSync(path)) return;
    for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]] !== undefined) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  }

  static fromEnvironment() {
    AppConfig.loadEnvFile();
    const config = new AppConfig({
      projectRoot,
      frontendRoot: resolve(projectRoot, 'frontend'),
      apiBase: process.env.RFID_API_BASE_URL,
      tokenUrl: process.env.IAM_TOKEN_URL,
      clientId: process.env.IAM_CLIENT_ID,
      clientSecret: process.env.IAM_CLIENT_SECRET,
      grantType: process.env.IAM_GRANT_TYPE || 'client_credentials',
      scope: process.env.IAM_SCOPE || 'email profile',
      port: Number(process.env.PORT || 8080)
    });
    config.validate();
    config.apiBase = config.apiBase.replace(/\/$/, '');
    return config;
  }

  constructor(values) { Object.assign(this, values); }

  validate() {
    const required = ['apiBase', 'tokenUrl', 'clientId', 'clientSecret'];
    const missing = required.filter((key) => !this[key]);
    if (missing.length) throw new Error(`Missing server configuration: ${missing.join(', ')}. Copy .env.example to .env and configure it.`);
  }
}
