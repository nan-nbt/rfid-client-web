import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppConfig } from '../config/app-config.mjs';

function validConfig(overrides = {}) {
  return new AppConfig({
    apiBase: 'https://rfid.example.test', tokenUrl: 'https://iam.example.test/token', clientId: 'client', clientSecret: 'secret',
    oidcIssuer: 'https://iam.example.test/realm', oidcClientId: 'web', oidcRedirectUri: 'http://127.0.0.1:8080/',
    basePath: '/', oidcScopes: 'openid profile email', oidcSessionTtlSeconds: 3600, dbDriver: 'oracle-jdbc-bridge',
    dbProtocol: 'TCP', dbHost: 'db.example.test', dbPort: '1521', dbServiceName: 'DEV', dbJavaCommand: 'java',
    dbJavacCommand: 'javac', dbJdbcDriverJar: '/tmp/driver.jar', dbUsername: 'test', dbPassword: 'test',
    barcodeBrandNo: '01', barcodeFactNo: '01', ...overrides
  });
}

test('AppConfig copies provided settings and accepts a valid configuration', () => {
  const config = validConfig();
  assert.equal(config.validate(), undefined);
  assert.equal(config.apiBase, 'https://rfid.example.test');
});

test('AppConfig reports missing required settings', () => {
  assert.throws(() => validConfig({ clientSecret: '' }).validate(), /Missing server configuration: clientSecret/);
});

test('AppConfig enforces base path, HTTPS issuer, openid scope and bounded session lifetime', () => {
  assert.throws(() => validConfig({ basePath: '/bad' }).validate(), /APP_BASE_PATH/);
  assert.throws(() => validConfig({ oidcIssuer: 'http://iam.example.test' }).validate(), /OIDC_ISSUER must use HTTPS/);
  assert.throws(() => validConfig({ oidcScopes: 'profile' }).validate(), /must include openid/);
  assert.throws(() => validConfig({ oidcSessionTtlSeconds: 59 }).validate(), /must be from 60 to 86400/);
  assert.throws(() => validConfig({ oidcRedirectUri: 'https://app.test/?code=x' }).validate(), /must not contain a query or fragment/);
});

test('AppConfig validates database identifiers and optional user info endpoint', () => {
  assert.throws(() => validConfig({ dbHost: 'bad host' }).validate(), /DB_HOST or DB_PORT/);
  assert.throws(() => validConfig({ dbServiceName: 'bad service' }).validate(), /DB_SERVICE_NAME or DB_SID/);
  assert.throws(() => validConfig({ oidcUserInfoEndpoint: 'http://iam.example.test/userinfo' }).validate(), /must use HTTPS/);
  assert.throws(() => validConfig({ dbProtocol: 'TCP;DROP' }).validate(), /DB_PROTOCOL contains unsupported characters/);
  assert.throws(() => validConfig({ dbJavaCommand: '' }).validate(), /Missing Oracle barcode lookup configuration/);
});

test('AppConfig loads quoted file values, keeps existing environment values, and ignores invalid lines', async (context) => {
  const directory = await mkdtemp(join(tmpdir(), 'rfid-app-config-test-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const envFile = join(directory, '.env');
  await writeFile(envFile, 'RFID_TEST_FROM_ENV="quoted value"\nRFID_TEST_PRECEDENCE=file\nINVALID-LINE\n lower = ignored\n# ignored\n');
  const previousValue = process.env.RFID_TEST_FROM_ENV;
  const previousPrecedence = process.env.RFID_TEST_PRECEDENCE;
  process.env.RFID_TEST_PRECEDENCE = 'existing';
  try {
    AppConfig.loadEnvFile(join(directory, 'missing.env'));
    AppConfig.loadEnvFile(envFile);
    assert.equal(process.env.RFID_TEST_FROM_ENV, 'quoted value');
    assert.equal(process.env.RFID_TEST_PRECEDENCE, 'existing');
    assert.equal(process.env.lower, undefined);
  } finally {
    if (previousValue === undefined) delete process.env.RFID_TEST_FROM_ENV;
    else process.env.RFID_TEST_FROM_ENV = previousValue;
    if (previousPrecedence === undefined) delete process.env.RFID_TEST_PRECEDENCE;
    else process.env.RFID_TEST_PRECEDENCE = previousPrecedence;
  }
});

test('AppConfig loads defaults from the environment and removes the trailing API slash', () => {
  const values = {
    RFID_API_BASE_URL: 'https://rfid.example.test/', IAM_TOKEN_URL: 'https://iam.example.test/token', IAM_CLIENT_ID: 'service', IAM_CLIENT_SECRET: 'secret',
    OIDC_ISSUER: 'https://iam.example.test/realm', OIDC_CLIENT_ID: 'web', OIDC_REDIRECT_URI: 'http://127.0.0.1:8080/',
    DB_HOST: 'db.example.test', DB_SERVICE_NAME: 'DEV', DB_JDBC_DRIVER_JAR: '/tmp/driver.jar', DB_USERNAME: 'test', DB_PASSWORD: 'test', IDX_BRAND_NO: '01', IDX_FACT_NO: '01'
  };
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  const keys = [...Object.keys(values), 'IAM_GRANT_TYPE', 'IAM_SCOPE', 'PORT', 'HOST', 'APP_BASE_PATH', 'OIDC_USERINFO_ENDPOINT', 'OIDC_SCOPES', 'OIDC_SESSION_TTL_SECONDS', 'OIDC_COOKIE_NAME', 'OIDC_COOKIE_SECURE', 'DB_DRIVER', 'DB_JAVA_COMMAND', 'DB_JAVAC_COMMAND', 'DB_PROTOCOL', 'DB_PORT', 'DB_SID'];
  const defaults = new Map(keys.map((key) => [key, process.env[key]]));
  try {
    for (const key of keys) delete process.env[key];
    for (const [key, value] of Object.entries(values)) process.env[key] = value;
    const config = AppConfig.fromEnvironment();
    assert.equal(config.apiBase, 'https://rfid.example.test');
    assert.equal(config.grantType, 'client_credentials');
    assert.equal(config.scope, 'email profile');
    assert.equal(config.port, 8080);
    assert.equal(config.host, '127.0.0.1');
    assert.equal(config.oidcCookieName, 'rfid_session');
    assert.equal(config.oidcCookieSecure, false);
    assert.equal(config.dbProtocol, 'TCP');
    assert.equal(config.dbPort, '1521');
    assert.equal(config.oracleBarcodeCompileDirectory, null);
  } finally {
    for (const [key, value] of defaults) value === undefined ? delete process.env[key] : process.env[key] = value;
  }
});
