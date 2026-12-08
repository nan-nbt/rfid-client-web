# RFID Reader Client Demo

A browser UI and local server for the RFID API documented in [`docs/rfidapi.md`](docs/rfidapi.md). Its Spec Kit baseline lives in [`specs/001-client-demo-app/`](specs/001-client-demo-app/spec.md), with project principles in [`.specify/memory/constitution.md`](.specify/memory/constitution.md).

## Project structure

```text
backend/
  config/       Environment and application configuration
  http/         HTTP server and request controllers
  services/     IAM token provider and RFID API client
  server.mjs    Backend composition root
frontend/
  index.html    Application page
  styles.css    Application styles
  js/           Browser app and focused UI/API modules
start.mjs       Local launcher (loads the configured CA chain)
AGENTS.md       Repository contribution and maintenance rules
.specify/       Project constitution
docs/           RFID API contract
specs/          Feature specs, plans, and task lists
```

## Start

Requires Node.js 18 or newer. From this directory, run:

```sh
npm start
```

Open `http://127.0.0.1:8080` and sign in through Keycloak. Enter the reader IP and port, then connect. The app uses the public Keycloak client with the Authorization Code flow and PKCE. The backend keeps the app session in an HTTP-only cookie. RFID API calls continue using the separate IAM service account; its access token and client secret are not sent to the browser.

The server listens on loopback only. Keep it local unless deployment is configured with appropriate access controls.

## Configuration

The local `.env` file contains the API, IAM, and Keycloak settings. `.env` is excluded from source control; `.env.example` documents the settings. The Keycloak issuer, public client ID, redirect URI, UserInfo endpoint, scopes, session lifetime, and cookie options are environment variables. The redirect URI is `http://127.0.0.1:8080/`; register it as both a valid redirect URI and a valid post-logout redirect URI for the Keycloak client. No Keycloak client secret is used. App sessions and pending sign-in transactions are stored in memory and are cleared when the server restarts. Signing out ends the app session and Keycloak SSO session; returning to the app then requires a fresh sign-in.

The server caches IAM access tokens in memory until shortly before expiry. Keycloak ID tokens are validated against the configured issuer, client audience, nonce, expiry, and the provider's signing keys before an app session is created. The Profile menu shows user claims returned by Keycloak's UserInfo endpoint and the ID token; access and ID tokens stay on the server.

`npm start` loads the TWCA CA chain from `certs/twca-ca-chain.pem` for Node's HTTPS requests. The bundle contains the issuer chain validated by Windows and excludes the server certificate. This keeps normal TLS certificate validation enabled. If the server certificate issuer changes, replace the bundle with the new trusted CA chain.

Automatic mode repeatedly reads inventory, selects each eligible tag by its TID, and writes the 24-zero EPC. It counts each successful API write for a distinct TID+EPC record once per run; records with missing TIDs and EPCs already set to zero are skipped. It clears the mask once after processing a scan batch. Manual mode supports inventory, tag masks, and writing one EPC per request. Batch writing is not available in the documented API.

See [`AGENTS.md`](AGENTS.md) for repository-specific coding instructions.
