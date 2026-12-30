import test from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createOracleBarcodeLookup } from '../services/oracle-barcode-lookup.mjs';

async function createBridgeFixture() {
  const directory = await mkdtemp(join(tmpdir(), 'rfid-barcode-service-test-'));
  const jar = join(directory, 'driver.jar');
  const source = join(directory, 'bridge.java');
  const compiler = join(directory, 'fake-javac');
  const java = join(directory, 'fake-java');
  const counts = join(directory, 'query-counts.txt');
  await writeFile(jar, 'test fixture');
  await writeFile(source, 'test fixture');
  await writeFile(compiler, '#!/bin/sh\nexit 0\n');
  await writeFile(java, '#!/bin/bash\nwhile IFS=$\'\\t\' read -r -a fields; do\n  printf \'%s\\n\' "${fields[4]}" >> "$RFID_TEST_QUERY_COUNTS"\n  printf \'%s\\t%s\\n\' "${fields[0]}" "$RFID_TEST_RESPONSE"\ndone\n');
  await chmod(compiler, 0o755);
  await chmod(java, 0o755);
  return { directory, jar, source, compiler, java, counts };
}

function createLookup(fixture) {
  return createOracleBarcodeLookup({
    dbDriver: 'oracle-jdbc-bridge',
    dbJavaCommand: fixture.java,
    dbJavacCommand: fixture.compiler,
    dbJdbcDriverJar: fixture.jar,
    oracleBarcodeBridgeSource: fixture.source,
    barcodeBrandNo: 'DEV',
    barcodeFactNo: 'F1',
    oracleBarcodeCompileDirectory: null
  });
}

async function withFixtureEnvironment(fixture, operation) {
  const previousResponse = process.env.RFID_TEST_RESPONSE;
  const previousCounts = process.env.RFID_TEST_QUERY_COUNTS;
  process.env.RFID_TEST_RESPONSE = '[]';
  process.env.RFID_TEST_QUERY_COUNTS = fixture.counts;
  try { return await operation(); }
  finally {
    if (previousResponse === undefined) delete process.env.RFID_TEST_RESPONSE;
    else process.env.RFID_TEST_RESPONSE = previousResponse;
    if (previousCounts === undefined) delete process.env.RFID_TEST_QUERY_COUNTS;
    else process.env.RFID_TEST_QUERY_COUNTS = previousCounts;
  }
}

test('Oracle barcode service compiles, starts, batches RFID lookups, and cleans up', async (context) => {
  const fixture = await createBridgeFixture();
  context.after(() => rm(fixture.directory, { recursive: true, force: true }));
  await withFixtureEnvironment(fixture, async () => {
    const lookup = createLookup(fixture);
    await lookup.ready;
    const codes = Array.from({ length: 501 }, (_, index) => index.toString(16).toUpperCase().padStart(20, '0'));
    assert.deepEqual(await lookup.findByRfidCodes([...codes, codes[0], 'invalid']), []);
    assert.deepEqual((await readFile(fixture.counts, 'utf8')).trim().split('\n'), ['500', '1']);
    const compileDirectory = lookup.config.oracleBarcodeCompileDirectory;
    await lookup.close();
    await assert.rejects(readFile(compileDirectory), { code: 'ENOENT' });
  });
});

test('Oracle barcode service rejects malformed child responses without leaking into results', async (context) => {
  const fixture = await createBridgeFixture();
  context.after(() => rm(fixture.directory, { recursive: true, force: true }));
  await withFixtureEnvironment(fixture, async () => {
    process.env.RFID_TEST_RESPONSE = '{not json';
    const lookup = createLookup(fixture);
    try {
      await lookup.ready;
      await assert.rejects(lookup.findByBarcode('B1'), /Oracle barcode lookup returned an invalid response/);
    } finally { await lookup.close(); }
  });
});

test('Oracle barcode service fails all pending lookups on child diagnostics and removes compiler output', async (context) => {
  const fixture = await createBridgeFixture();
  context.after(() => rm(fixture.directory, { recursive: true, force: true }));
  await withFixtureEnvironment(fixture, async () => {
    await writeFile(fixture.java, '#!/bin/bash\nwhile IFS=$\'\\t\' read -r -a fields; do\n  printf \'database connection details\\n\' >&2\ndone\n');
    const lookup = createLookup(fixture);
    await lookup.ready;
    const compileDirectory = lookup.config.oracleBarcodeCompileDirectory;
    await assert.rejects(lookup.findByBarcode('B1'), /Oracle barcode lookup failed/);
    await lookup.close();
    await assert.rejects(readFile(compileDirectory), { code: 'ENOENT' });
  });
});

test('Oracle barcode service terminates a bridge that ignores stdin shutdown', async (context) => {
  const fixture = await createBridgeFixture();
  context.after(() => rm(fixture.directory, { recursive: true, force: true }));
  const hangingBridge = join(fixture.directory, 'hanging-bridge.mjs');
  await writeFile(fixture.java, `#!/bin/sh\nexec "${process.execPath}" "${hangingBridge}"\n`);
  await writeFile(hangingBridge, [
    'process.stdin.resume();',
    "process.on('SIGTERM', () => {});",
    'setInterval(() => {}, 1000);',
    ''
  ].join('\n'));
  await chmod(fixture.java, 0o755);

  const lookup = createLookup(fixture);
  context.after(async () => {
    if (lookup.process?.exitCode === null && lookup.process?.signalCode === null) lookup.process.kill('SIGKILL');
    await lookup.close();
  });
  await lookup.ready;
  const compileDirectory = lookup.config.oracleBarcodeCompileDirectory;

  await Promise.race([
    lookup.close(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Oracle bridge shutdown did not finish within five seconds.')), 5000))
  ]);

  assert.equal(lookup.process.signalCode, 'SIGKILL');
  await assert.rejects(readFile(compileDirectory), { code: 'ENOENT' });
});

test('Oracle barcode service rejects a missing JDBC driver before process startup', async (context) => {
  const fixture = await createBridgeFixture();
  context.after(() => rm(fixture.directory, { recursive: true, force: true }));
  const lookup = createLookup({ ...fixture, jar: join(fixture.directory, 'missing.jar') });
  await assert.rejects(lookup.ready, /Configured Oracle JDBC driver JAR was not found/);
  lookup.config.oracleBarcodeCompileDirectory = fixture.directory;
  await lookup.close();
});
