import { AppConfig } from './config/app-config.mjs';
import { AppServer } from './http/app-server.mjs';
import { AuthController } from './http/auth-controller.mjs';
import { RfidApiController } from './http/rfid-api-controller.mjs';
import { StaticFileController } from './http/static-file-controller.mjs';
import { AccessTokenProvider } from './services/access-token-provider.mjs';
import { RfidApiClient } from './services/rfid-api-client.mjs';
import { AuthSessionStore } from './services/auth-session-store.mjs';
import { OidcProviderClient } from './services/oidc-provider-client.mjs';

try {
  const config = AppConfig.fromEnvironment();
  const tokenProvider = new AccessTokenProvider(config);
  const apiClient = new RfidApiClient(config, tokenProvider);
  const authProvider = new OidcProviderClient(config);
  const sessions = new AuthSessionStore(config.oidcSessionTtlSeconds);
  const authController = new AuthController(config, authProvider, sessions);
  const server = new AppServer(config, new RfidApiController(apiClient), new StaticFileController(config.frontendRoot), authController);
  server.listen();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
