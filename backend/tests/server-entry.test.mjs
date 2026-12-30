import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { access, chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const launcherEntry = fileURLToPath(new URL('../../start.mjs', import.meta.url));
const serverEntry = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function reservePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForFile(path) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try { await access(path); return; }
    catch { await new Promise((resolve) => setTimeout(resolve, 10)); }
  }
  throw new Error(`Timed out waiting for ${path}`);
}

function serverEnvironment(port, extra = {}) {
  return {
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
    DB_USERNAME: 'test-user',
    DB_PASSWORD: 'test-password',
    IDX_BRAND_NO: 'TEST',
    IDX_FACT_NO: 'TEST',
    ...extra
  };
}

function captureOutput(child) {
  const output = { stdout: '', stderr: '' };
  child.stdout.setEncoding('utf8').on('data', (chunk) => { output.stdout += chunk; });
  child.stderr.setEncoding('utf8').on('data', (chunk) => { output.stderr += chunk; });
  return output;
}

async function waitForListening(child, output) {
  let timeout;
  try {
    await Promise.race([
      new Promise((resolve, reject) => {
        const check = () => {
          if (output.stdout.includes('listening on')) resolve();
          else if (child.exitCode !== null || child.signalCode !== null) reject(new Error(`Server exited before listening: ${output.stdout} ${output.stderr}`));
        };
        child.stdout.on('data', check);
        child.once('exit', check);
      }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(`Server startup timed out: ${output.stdout} ${output.stderr}`)), 10_000); })
    ]);
  } finally { clearTimeout(timeout); }
}

test('start launcher forwards one SIGINT and waits for graceful server shutdown', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'rfid-server-entry-sigint-test-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const jdbcJar = join(directory, 'driver.jar');
  const javac = join(directory, 'fake-javac');
  const java = join(directory, 'fake-java');
  const helper = join(directory, 'fake-java-helper.mjs');
  const shutdownMarker = join(directory, 'shutdown-marker.txt');
  const helperPidFile = join(directory, 'helper-pid.txt');
  const shutdownCountFile = join(directory, 'shutdown-count.txt');
  const helperExitFile = join(directory, 'helper-exit.txt');
  await writeFile(jdbcJar, 'test fixture');
  await writeFile(javac, '#!/bin/sh\nexit 0\n');
  await writeFile(java, `#!/bin/sh\nexec "${process.execPath}" "$RFID_TEST_HELPER"\n`);
  await writeFile(helper, [
    "import { appendFileSync, writeFileSync } from 'node:fs';",
    "writeFileSync(process.env.RFID_TEST_HELPER_PID, String(process.pid));",
    "process.on('exit', () => { appendFileSync(process.env.RFID_TEST_HELPER_EXIT, 'exited\\n'); });",
    "process.on('SIGINT', () => { appendFileSync(process.env.RFID_TEST_SHUTDOWN_COUNT, 'SIGINT\\n'); });",
    'process.stdin.resume();',
    "process.stdin.on('end', () => { appendFileSync(process.env.RFID_TEST_SHUTDOWN_MARKER, 'closed\\n'); setTimeout(() => process.exit(0), 150); });",
    'setInterval(() => {}, 1000);',
    ''
  ].join('\n'));
  await chmod(javac, 0o755);
  await chmod(java, 0o755);

  const port = await reservePort();
  const child = spawn(process.execPath, [launcherEntry], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: serverEnvironment(port, {
      DB_JDBC_DRIVER_JAR: jdbcJar,
      DB_JAVA_COMMAND: java,
      DB_JAVAC_COMMAND: javac,
      RFID_TEST_HELPER: helper,
      RFID_TEST_SHUTDOWN_MARKER: shutdownMarker,
      RFID_TEST_HELPER_PID: helperPidFile,
      RFID_TEST_SHUTDOWN_COUNT: shutdownCountFile,
      RFID_TEST_HELPER_EXIT: helperExitFile
    }),
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true
  });
  const output = captureOutput(child);
  context.after(() => {
    try { process.kill(-child.pid, 'SIGKILL'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  });
  await waitForListening(child, output);
  await waitForFile(helperPidFile);

  const exited = once(child, 'exit');
  try { process.kill(-child.pid, 'SIGINT'); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
  const [code, signal] = await Promise.race([
    exited,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Launcher did not stop after SIGINT: ${output.stdout} ${output.stderr}`)), 5000))
  ]);

  assert.equal(signal, null);
  assert.equal(code, 130, output.stderr);
  assert.match(await readFile(shutdownMarker, 'utf8'), /closed/);
  assert.equal((await readFile(shutdownCountFile, 'utf8')).trim().split('\n').length, 1);
  await waitForFile(helperExitFile);
  assert.match(output.stdout, /listening on/);
});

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
    env: serverEnvironment(port, { DB_JDBC_DRIVER_JAR: jdbcJar, DB_JAVA_COMMAND: java, DB_JAVAC_COMMAND: javac }),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const output = captureOutput(child);
  context.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  });
  await waitForListening(child, output);

  const unauthorized = await fetch(`http://127.0.0.1:${port}/api/barcode-information?barcode=B1`);
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).error.message, 'Sign-in is required.');

  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  const [code, signal] = await exited;
  assert.equal(signal, null);
  assert.equal(code, 0, output.stderr);
  assert.match(output.stdout, /listening on/);
});
