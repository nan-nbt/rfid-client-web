import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../services/oracle-jdbc-bridge/OracleBarcodeBridge.java', import.meta.url));
const encode = (value) => Buffer.from(value).toString('base64');

async function compileBridge(directory) {
  execFileSync(process.env.JAVAC || 'javac', ['-d', directory, source]);
}

test('Oracle JDBC bridge compiles and emits generic errors for malformed requests and missing configuration', async (context) => {
  const output = await mkdtemp(join(tmpdir(), 'rfid-bridge-test-'));
  context.after(() => rm(output, { recursive: true, force: true }));
  await compileBridge(output);
  const environment = { ...process.env };
  for (const name of ['DB_SERVICE_NAME', 'DB_SID', 'DB_HOST', 'DB_PORT', 'DB_USERNAME', 'DB_PASSWORD']) delete environment[name];
  const malformed = ['bad', '1\tYnJhbmQ=\tZmFjdA==\tbarcode\t1\t'];
  const validScopeMissingDatabase = `2\t${encode('brand')}\t${encode('fact')}\tbarcode\t1\t${encode('B1')}`;
  const result = spawnSync(process.env.JAVA || 'java', ['-cp', output, 'OracleBarcodeBridge'], { input: `${[...malformed, validScopeMissingDatabase].join('\n')}\n`, encoding: 'utf8', env: environment });
  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.trim().split('\n');
  assert.deepEqual(lines.map((line) => line.split('\t')[0]), ['bad', '1', '2']);
  for (const line of lines) {
    assert.equal(line.split('\t')[1], '{"error":"Oracle barcode lookup failed"}');
    assert.doesNotMatch(line, /DB_PASSWORD|jdbc:oracle|IllegalStateException/);
  }
});

test('Oracle JDBC bridge JSON serializer escapes values and preserves nulls', async (context) => {
  const output = await mkdtemp(join(tmpdir(), 'rfid-bridge-test-'));
  context.after(() => rm(output, { recursive: true, force: true }));
  await compileBridge(output);
  const harness = join(output, 'BridgeSerializerHarness.java');
  await writeFile(harness, `import java.lang.reflect.Method; import java.util.List; public class BridgeSerializerHarness { public static void main(String[] args) throws Exception { Method serializer = OracleBarcodeBridge.class.getDeclaredMethod("toJson", List.class); serializer.setAccessible(true); String[] row = {"B\\\"1\\\\", null, "line\\nbreak\\tcontrol", "1", "article", "size", "L", "time", "in", "stock", "position", "date", "01234567890123456789", "dem"}; System.out.print(serializer.invoke(null, java.util.Collections.singletonList(row))); } }`);
  execFileSync(process.env.JAVAC || 'javac', ['-cp', output, '-d', output, harness]);
  const result = execFileSync(process.env.JAVA || 'java', ['-cp', output, 'BridgeSerializerHarness'], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(result), [{
    barcode: 'B"1\\', productionDate: null, spec: 'line\nbreak\tcontrol', specVersion: '1', article: 'article', size: 'size', lr: 'L',
    scanTime: 'time', inOut: 'in', stock: 'stock', position: 'position', inOutDate: 'date', rfidCode: '01234567890123456789', dem: 'dem'
  }]);
});
