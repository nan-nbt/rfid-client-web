import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from './backend/services/logger.mjs';

const logger = createLogger();
const root = fileURLToPath(new URL('.', import.meta.url));
const caBundle = resolve(root, 'certs', 'twca-ca-chain.pem');
const child = spawn(process.execPath, ['backend/server.mjs'], {
  cwd: root,
  env: { ...process.env, NODE_EXTRA_CA_CERTS: caBundle },
  stdio: 'inherit'
});

child.on('error', (error) => {
  logger.error(`Could not start the RFID client server: ${error.message}`);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
