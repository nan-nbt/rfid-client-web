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

const shutdownSignalExitCodes = { SIGINT: 130, SIGTERM: 143 };
let shutdownSignal = null;

for (const signal of Object.keys(shutdownSignalExitCodes)) {
  process.once(signal, () => {
    shutdownSignal = signal;
    if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  });
}

child.on('error', (error) => {
  logger.error(`Could not start the RFID client server: ${error.message}`);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  if (shutdownSignal) process.exitCode = shutdownSignalExitCodes[shutdownSignal];
  else if (signal) process.kill(process.pid, signal);
  else process.exitCode = code ?? 1;
});
