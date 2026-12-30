import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { errorPayload, jsonResponse } from '../http/http-helpers.mjs';

const MAX_CODES_PER_QUERY = 500;
const MAX_ROWS_PER_LOOKUP = 2000;
const RESPONSE_TIMEOUT_MS = 15_000;
const SHUTDOWN_TIMEOUT_MS = 1_000;

function waitForProcessExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    const onExit = () => {
      clearTimeout(timeout);
      resolve(true);
    };
    const timeout = setTimeout(() => {
      child.removeListener('exit', onExit);
      resolve(false);
    }, timeoutMs);
    timeout.unref();
    child.once('exit', onExit);
  });
}

export class OracleBarcodeController {
  constructor(lookup) { this.lookup = lookup; }

  isSameOrigin(req) {
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin') return false;
    if (!req.headers.origin) return true;
    try { return new URL(req.headers.origin).host === req.headers.host; }
    catch { return false; }
  }

  async handle(req, res, url) {
    if (!this.isSameOrigin(req)) return jsonResponse(res, 403, errorPayload(403, 'Forbidden', 'Cross-origin requests are not allowed.'));
    if (req.method !== 'GET') return jsonResponse(res, 405, errorPayload(405, 'Method Not Allowed', 'barcode-information requires GET.'));
    if (url.searchParams.has('barcode') && url.searchParams.has('rfidCode')) {
      return jsonResponse(res, 400, errorPayload(400, 'Bad Request', 'Provide a barcode or RFID codes, not both.'));
    }

    const barcodes = url.searchParams.getAll('barcode');
    const codes = [...new Set(url.searchParams.getAll('rfidCode').flatMap((value) => value.split(',')))];
    if (barcodes.length) {
      if (barcodes.length !== 1 || !barcodes[0].trim() || barcodes[0].length > 256) {
        return jsonResponse(res, 400, errorPayload(400, 'Bad Request', 'Provide exactly one barcode between 1 and 256 characters.'));
      }
    } else if (!codes.length || codes.some((code) => !/^[0-9A-F]{20}$/.test(code))) {
      return jsonResponse(res, 400, errorPayload(400, 'Bad Request', 'Provide one or more valid 20-character RFID codes.'));
    } else if (codes.length > 1000) {
      return jsonResponse(res, 400, errorPayload(400, 'Bad Request', 'Request no more than 1000 RFID codes at a time.'));
    }

    try {
      const rows = barcodes.length
        ? await this.lookup.findByBarcode(barcodes[0])
        : await this.lookup.findByRfidCodes(codes);
      return jsonResponse(res, 200, { success: true, data: rows });
    } catch {
      return jsonResponse(res, 502, errorPayload(502, 'Bad Gateway', 'Could not retrieve barcode information from the database.'));
    }
  }
}

export function createOracleBarcodeLookup(config) {
  if (config.dbDriver !== 'oracle-jdbc-bridge') throw new Error('Unsupported Oracle database driver.');
  return new OracleJdbcBridgeLookup(config);
}

class OracleJdbcBridgeLookup {
  constructor(config) {
    this.config = config;
    this.process = null;
    this.pending = new Map();
    this.responseBuffer = '';
    this.failure = null;
    this.stderrBuffer = '';
    this.nextRequestId = 0;
    this.ready = this.start();
  }

  async findByBarcode(barcode) {
    return this.query(barcode);
  }

  async findByRfidCodes(rfidCodes) {
    const codes = [...new Set(rfidCodes.filter((code) => /^[0-9A-F]{20}$/.test(code)))].sort();
    const rows = [];
    for (let offset = 0; offset < codes.length; offset += MAX_CODES_PER_QUERY) {
      rows.push(...await this.query({ rfidCodes: codes.slice(offset, offset + MAX_CODES_PER_QUERY) }));
      if (rows.length >= MAX_ROWS_PER_LOOKUP) return rows.slice(0, MAX_ROWS_PER_LOOKUP);
    }
    return rows;
  }

  async query(criteria) {
    await this.ready;
    if (this.failure) throw this.failure;
    const requestId = String(++this.nextRequestId);
    const isBarcodeQuery = typeof criteria === 'string';
    const values = isBarcodeQuery ? [criteria] : criteria.rfidCodes;
    const fields = [
      requestId,
      Buffer.from(this.config.barcodeBrandNo, 'utf8').toString('base64'),
      Buffer.from(this.config.barcodeFactNo, 'utf8').toString('base64'),
      isBarcodeQuery ? 'barcode' : 'rfidCode',
      String(values.length),
      ...values.map((value) => Buffer.from(value, 'utf8').toString('base64'))
    ];
    const promise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error('Oracle barcode lookup timed out.'));
      }, RESPONSE_TIMEOUT_MS);
      this.pending.set(requestId, { resolve, reject, timeout });
    });
    this.process.stdin.write(`${fields.join('\t')}\n`, (error) => {
      if (!error) return;
      const pending = this.pending.get(requestId);
      if (!pending) return;
      clearTimeout(pending.timeout);
      this.pending.delete(requestId);
      pending.reject(new Error('Could not send the barcode lookup to the Oracle connection.'));
    });
    return promise;
  }

  async start() {
    try {
      if (!existsSync(this.config.dbJdbcDriverJar)) throw new Error('Configured Oracle JDBC driver JAR was not found.');
      this.config.oracleBarcodeCompileDirectory = await mkdtemp(resolve(tmpdir(), 'rfid-client-web-oracle-barcode-bridge-'));
      await this.compileBridge();
      await this.startProcess();
    } catch (error) {
      if (this.config.oracleBarcodeCompileDirectory) {
        await rm(this.config.oracleBarcodeCompileDirectory, { recursive: true, force: true });
      }
      throw new Error(`Could not initialize the Oracle barcode lookup: ${error.message}`);
    }
  }

  compileBridge() {
    return new Promise((resolve, reject) => {
      const compiler = spawn(this.config.dbJavacCommand, [
        '--class-path', this.config.dbJdbcDriverJar,
        '-d', this.config.oracleBarcodeCompileDirectory,
        this.config.oracleBarcodeBridgeSource
      ], { stdio: ['ignore', 'ignore', 'pipe'] });
      const errors = [];
      compiler.stderr.on('data', (chunk) => errors.push(chunk));
      compiler.once('error', reject);
      compiler.once('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Java JDBC bridge compilation exited with status ${code}${errors.length ? `: ${Buffer.concat(errors).toString('utf8').slice(0, 500)}` : '.'}`));
      });
    });
  }

  startProcess() {
    this.process = spawn(this.config.dbJavaCommand, [
      '--class-path', `${this.config.oracleBarcodeCompileDirectory}:${this.config.dbJdbcDriverJar}`,
      'OracleBarcodeBridge'
    ], { cwd: this.config.oracleBarcodeCompileDirectory, stdio: ['pipe', 'pipe', 'pipe'] });
    this.process.stdout.on('data', (chunk) => this.onOutput(chunk));
    this.process.stderr.on('data', (chunk) => this.onErrorOutput(chunk));
    this.process.once('error', (error) => this.fail(`Oracle JDBC connection could not start: ${error.message}`));
    this.process.once('exit', (code, signal) => this.fail(`Oracle JDBC connection stopped (exit ${code ?? signal ?? 'unknown'}).`));
  }

  onOutput(chunk) {
    this.responseBuffer += chunk.toString('utf8');
    let newline;
    while ((newline = this.responseBuffer.indexOf('\n')) >= 0) {
      const line = this.responseBuffer.slice(0, newline).replace(/\r$/, '');
      this.responseBuffer = this.responseBuffer.slice(newline + 1);
      this.resolveResponse(line);
    }
  }

  resolveResponse(line) {
    const separator = line.indexOf('\t');
    if (separator < 0) return;
    const requestId = line.slice(0, separator);
    const pending = this.pending.get(requestId);
    if (!pending) return;
    clearTimeout(pending.timeout);
    this.pending.delete(requestId);
    try {
      const result = JSON.parse(line.slice(separator + 1));
      if (!Array.isArray(result)) {
        throw new Error('Oracle barcode lookup failed.');
      }
      pending.resolve(result);
    } catch {
      pending.reject(new Error('Oracle barcode lookup returned an invalid response.'));
    }
  }

  onErrorOutput() {
    this.fail('Oracle barcode lookup failed.');
  }

  fail(message) {
    if (!this.failure) this.failure = new Error(message);
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(this.failure);
    }
    this.pending.clear();
  }

  async close() {
    this.process?.stdin.end();
    if (!this.process) {
      await rm(this.config.oracleBarcodeCompileDirectory, { recursive: true, force: true });
      return;
    }
    if (this.process.exitCode === null && this.process.signalCode === null) {
      if (!await waitForProcessExit(this.process, SHUTDOWN_TIMEOUT_MS)) {
        this.process.kill('SIGTERM');
        if (!await waitForProcessExit(this.process, SHUTDOWN_TIMEOUT_MS)) {
          this.process.kill('SIGKILL');
          await waitForProcessExit(this.process, SHUTDOWN_TIMEOUT_MS);
        }
      }
    }
    await rm(this.config.oracleBarcodeCompileDirectory, { recursive: true, force: true });
  }
}
