# RFID Client Web

A Vue browser UI and Node.js server that proxies RFID REST operations through a server-side service account. The app's supported operation/method allowlist is recorded in its [as-built specification](specs/001-rfid-client-web/spec.md) and implemented in `backend/services/rfid-api-client.mjs`. [`docs/dependency/rfidapi.md`](docs/dependency/rfidapi.md) is the vendor's Windows UHF DLL manual, not the REST API contract. The Vue migration is recorded in [`specs/002-vue-frontend/`](specs/002-vue-frontend/spec.md); project principles are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md).

## Project structure

```text
backend/
  config/       Environment and application configuration
  http/         HTTP server and request controllers
  services/     IAM/RFID and Oracle barcode integrations
  server.mjs    Backend composition root
frontend/
  index.html    Vite application entry
  styles.css    Shared design system
  js/           Vue app, components, and composables
  public/       Static assets copied into the production bundle
  dist/         Generated frontend bundle (not source controlled)
vite.config.js  Vue/Vite build configuration
start.mjs       Local launcher (loads the configured CA chain)
Dockerfile      Multi-stage production image build
compose.yaml    Loopback-only app container configuration
AGENTS.md       Repository contribution and maintenance rules
.specify/       Project constitution
docs/
  dependency/    Vendor Windows UHF DLL manual
  deployment/    Docker deployment and update guide
specs/           Feature specs, plans, and task lists
```

## Start

Requires Node.js 22.12 or newer for the Vue/Vite build, plus a Java JDK (`java` and `javac`) and an approved Oracle JDBC driver JAR for server-side barcode lookups. Copy `.env.example` to `.env`, configure its required RFID, Keycloak, and Oracle values, and set `DB_JDBC_DRIVER_JAR` to the local JAR path. Place the trusted CA chain at `certs/twca-ca-chain.pem` for outbound HTTPS calls. Then build the frontend and start the Node server:

```sh
cp .env.example .env
# Edit .env with the required settings before starting the application.
npm ci
npm run build
npm start
```

Open `http://127.0.0.1:8080` and sign in through Keycloak. Use the **Configurations** gear control at the bottom-right of the main content card to enter the reader IP and port, then connect. The app uses the public Keycloak client with the Authorization Code flow and PKCE. The backend keeps the app session in an HTTP-only cookie. RFID API calls continue using the separate IAM service account; its access token and client secret are not sent to the browser.

The sidebar has three placeholder entries under **Example Sections**; the implemented workflows are **Mass Batch Initialize Tag**, **Gate Authorization Tag**, and **Verification Tag** under **Main Menus**. The signed-in user menu provides Account, Theme, Language, Support contact, and Help. Choose English, Bahasa Indonesia, or Simplified Chinese under Language; the choice is saved in browser storage.

For frontend development, run `npm run dev:build` in one terminal to rebuild the Vite bundle on source changes, and keep `npm start` running in another. Refresh the page at the backend URL to load each rebuilt bundle.

The server listens on loopback only. Keep it local unless deployment is configured with appropriate access controls.

## Configuration

The Oracle bridge uses the Oracle thin TCP JDBC URL with a service name (preferred) or SID. `DB_PROTOCOL` is retained and validated for configuration compatibility but does not change the bridge's TCP connection mode. Oracle database credentials, the JDBC driver, RFID service credentials, and user sessions remain server-side. For the complete configuration reference and operating boundaries, see the [as-built application specification](specs/001-rfid-client-web/spec.md).

The server caches IAM access tokens in memory until shortly before expiry. Keycloak ID tokens are validated against the configured issuer, client audience, nonce, expiry, and the provider's signing keys before an app session is created. The Account menu shows user claims returned by Keycloak's UserInfo endpoint and the ID token; access and ID tokens stay on the server.

`npm start` loads the TWCA CA chain from `certs/twca-ca-chain.pem` for Node's HTTPS requests. The bundle contains the issuer chain validated by Windows and excludes the server certificate. This keeps normal TLS certificate validation enabled. If the server certificate issuer changes, replace the bundle with the new trusted CA chain.

Automatic mode repeatedly reads inventory, selects each eligible tag by its TID, and writes the 24-zero EPC. It counts each successful API write for a distinct TID+EPC record once per run; records with missing TIDs and EPCs already set to zero are skipped. It clears the mask once after processing a scan batch. Manual mode provides Read tags for inventory, tag masks, and Write EPC for one EPC per request. The app's RFID REST allowlist has no batch-write operation.

## Checks

The app REST method allowlist is in `backend/services/rfid-api-client.mjs`; `docs/dependency/rfidapi.md` is a Windows UHF DLL manual, not the REST contract. For the exact supported methods and routes, consult the implementation and [application specification](specs/001-rfid-client-web/spec.md).

Run the focused language test and production frontend build with:

```sh
node --test frontend/js/composables/use-language.test.js
npm run build
```

The language test is currently the only checked-in test file; there is no `npm test` script.

See [`AGENTS.md`](AGENTS.md) for repository-specific coding instructions. For a Linux VM deployment and future update procedure using Docker Compose and host Nginx, follow [`docs/deployment/deploy-docker.md`](docs/deployment/deploy-docker.md).
