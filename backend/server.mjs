import { AppConfig } from './config/app-config.mjs';
import { AppServer } from './http/app-server.mjs';
import { RfidApiController } from './http/rfid-api-controller.mjs';
import { StaticFileController } from './http/static-file-controller.mjs';
import { AccessTokenProvider } from './services/access-token-provider.mjs';
import { RfidApiClient } from './services/rfid-api-client.mjs';

try {
  const config = AppConfig.fromEnvironment();
  const tokenProvider = new AccessTokenProvider(config);
  const apiClient = new RfidApiClient(config, tokenProvider);
  const server = new AppServer(config, new RfidApiController(apiClient), new StaticFileController(config.frontendRoot));
  server.listen();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
