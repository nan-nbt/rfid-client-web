import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const serverEntry = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function reservePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

test('server entry starts local routes and gracefully closes the Oracle bridge on SIGTERM', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'rfid-server-entry-test-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const jdbcJar = join(directory, 'driver.jar');
  const javac = join(directory, 'fake-javac');
  const java = join(directory, 'fake-java');
  await writeFile(jdbcJar, 'test fixture');
  await writeFile(javac, '#!/bin/sh\nexit 0\n');
  await writeFile(java, '#!/bin/bash\nwhile IFS=$\'\\t\' read -r request_id _; do printf \'%s\\t[]\\n\' "$request_id"; done\n');
  await chmod(javac, 0o755);
  await chmod(java, 0o755);

  const port = await reservePort();
  const child = spawn(process.execPath, [serverEntry], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: {
      ...process.env,
      RFID_API_BASE_URL: 'https://rfid-api.example.test/',
      IAM_TOKEN_URL: 'https://iam.example.test/token',
      IAM_CLIENT_ID: 'test-service',
      IAM_CLIENT_SECRET: 'test-secret',
      OIDC_ISSUER: 'https://iam.example.test/realm',
      OIDC_CLIENT_ID: 'test-web',
      OIDC_REDIRECT_URI: `http://127.0.0.1:${port}/`,
      PORT: String(port),
      HOST: '127.0.0.1',
      DB_HOST: '127.0.0.1',
      DB_PORT: '1521',
      DB_SERVICE_NAME: 'TEST',
      DB_JDBC_DRIVER_JAR: jdbcJar,
      DB_JAVA_COMMAND: java,
      DB_JAVAC_COMMAND: javac,
      DB_USERNAME: 'test-user',
      DB_PASSWORD: 'test-password',
      IDX_BRAND_NO: 'TEST',
      IDX_FACT_NO: 'TEST'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
  let shutdownRequested = false;
  context.after(() => {
    if (!shutdownRequested && child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  });

  let startupTimeout;
  try {
    await Promise.race([
      new Promise((resolve, reject) => {
        const check = () => {
          if (stdout.includes('listening on')) resolve();
          else if (child.exitCode !== null || child.signalCode !== null) reject(new Error(`Server exited before listening: ${stdout} ${stderr}`));
        };
        child.stdout.on('data', check);
        child.once('exit', check);
      }),
      new Promise((_, reject) => { startupTimeout = setTimeout(() => reject(new Error(`Server startup timed out: ${stdout} ${stderr}`)), 10_000); })
    ]);
  } finally { clearTimeout(startupTimeout); }
  const unauthorized = await fetch(`http://127.0.0.1:${port}/api/barcode-information?barcode=B1`);
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).error.message, 'Sign-in is required.');

  const exited = once(child, 'exit');
  shutdownRequested = true;
  child.kill('SIGTERM');
  const [code, signal] = await exited;
  assert.equal(signal, null);
  assert.equal(code, 0, stderr);
  assert.match(stdout, /listening on/);
});
