# RFID Client Web

A Vue browser UI and local server for the RFID API documented in [`docs/rfidapi.md`](docs/rfidapi.md). Its as-built specification lives in [`specs/001-rfid-client-web/`](specs/001-rfid-client-web/spec.md); the Vue migration is recorded in [`specs/002-vue-frontend/`](specs/002-vue-frontend/spec.md). Project principles are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md).

## Project structure

```text
backend/
  config/       Environment and application configuration
  http/         HTTP server and request controllers
  services/     IAM token provider and RFID API client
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
docs/           RFID API contract
specs/          Feature specs, plans, and task lists
```

## Start

Requires Node.js 22.12 or newer for the Vue/Vite build. Build the frontend, then start the Node server:

```sh
npm ci
npm run build
npm start
```

Open `http://127.0.0.1:8080` and sign in through Keycloak. Use the gear Configuration control at the bottom of the main frame to enter the reader IP and port, then connect. The app uses the public Keycloak client with the Authorization Code flow and PKCE. The backend keeps the app session in an HTTP-only cookie. RFID API calls continue using the separate IAM service account; its access token and client secret are not sent to the browser.

The signed-in user menu provides Account, Theme, Language, Support contact, and Help. Choose English, Bahasa Indonesia, or Simplified Chinese under Language; the choice is saved in browser storage.

For frontend development, run `npm run dev:build` in one terminal to rebuild the Vite bundle on source changes, and keep `npm start` running in another. Refresh the page at the backend URL to load each rebuilt bundle.

The server listens on loopback only. Keep it local unless deployment is configured with appropriate access controls.

## Configuration

The local `.env` file contains the API, IAM, and Keycloak settings. `.env` is excluded from source control; `.env.example` documents the settings. The Keycloak issuer, public client ID, redirect URI, UserInfo endpoint, scopes, session lifetime, and cookie options are environment variables. The redirect URI is `http://127.0.0.1:8080/`; register it as both a valid redirect URI and a valid post-logout redirect URI for the Keycloak client. No Keycloak client secret is used. App sessions and pending sign-in transactions are stored in memory and are cleared when the server restarts. Signing out ends the app session and Keycloak SSO session; returning to the app then requires a fresh sign-in.

The server caches IAM access tokens in memory until shortly before expiry. Keycloak ID tokens are validated against the configured issuer, client audience, nonce, expiry, and the provider's signing keys before an app session is created. The Account menu shows user claims returned by Keycloak's UserInfo endpoint and the ID token; access and ID tokens stay on the server.

`npm start` loads the TWCA CA chain from `certs/twca-ca-chain.pem` for Node's HTTPS requests. The bundle contains the issuer chain validated by Windows and excludes the server certificate. This keeps normal TLS certificate validation enabled. If the server certificate issuer changes, replace the bundle with the new trusted CA chain.

Automatic mode repeatedly reads inventory, selects each eligible tag by its TID, and writes the 24-zero EPC. It counts each successful API write for a distinct TID+EPC record once per run; records with missing TIDs and EPCs already set to zero are skipped. It clears the mask once after processing a scan batch. Manual mode provides Read tags for inventory, tag masks, and Write EPC for one EPC per request. Batch writing is not available in the documented API.

See [`AGENTS.md`](AGENTS.md) for repository-specific coding instructions.

For a Linux VM deployment and future update procedure using Docker Compose and host Nginx, follow [`docs/deploy-docker.md`](docs/deploy-docker.md) or [`docs/deploy-docker.pdf`](docs/deploy-docker.pdf).
