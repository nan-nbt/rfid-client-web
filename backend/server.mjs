import { AppConfig } from './config/app-config.mjs';
import { AppServer } from './http/app-server.mjs';
import { AuthController } from './http/auth-controller.mjs';
import { RfidApiController } from './http/rfid-api-controller.mjs';
import { StaticFileController } from './http/static-file-controller.mjs';
import { AccessTokenProvider } from './services/access-token-provider.mjs';
import { RfidApiClient } from './services/rfid-api-client.mjs';
import { AuthSessionStore } from './services/auth-session-store.mjs';
import { OidcProviderClient } from './services/oidc-provider-client.mjs';
import { OracleBarcodeController, createOracleBarcodeLookup } from './services/oracle-barcode-lookup.mjs';

async function stopServer(appServer, barcodeLookup) {
  await new Promise((resolve, reject) => {
    appServer.server.close((error) => error ? reject(error) : resolve());
    appServer.server.closeAllConnections?.();
  }).catch((error) => console.error(`Could not close the HTTP server cleanly: ${error.message}`));
  try {
    await barcodeLookup.close();
  } catch (error) {
    console.error(`Could not stop the Oracle barcode connection cleanly: ${error.message}`);
  }
}

try {
  const config = AppConfig.fromEnvironment();
  const tokenProvider = new AccessTokenProvider(config);
  const apiClient = new RfidApiClient(config, tokenProvider);
  const authProvider = new OidcProviderClient(config);
  const sessions = new AuthSessionStore(config.oidcSessionTtlSeconds);
  const authController = new AuthController(config, authProvider, sessions);
  const barcodeLookup = createOracleBarcodeLookup(config);
  await barcodeLookup.ready;
  const barcodeController = new OracleBarcodeController(barcodeLookup);
  const server = new AppServer(config, new RfidApiController(apiClient), new StaticFileController(config.frontendRoot), authController, barcodeController);
  server.listen();
  process.once('SIGINT', () => void stopServer(server, barcodeLookup));
  process.once('SIGTERM', () => void stopServer(server, barcodeLookup));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
