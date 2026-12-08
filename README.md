# RFID Reader Client Demo

A browser UI and local server for the RFID API documented in [`docs/rfidapi.md`](docs/rfidapi.md).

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
  js/           Browser controller and reusable UI/API classes
start.mjs       Local launcher (loads the configured CA chain)
```

## Start

Requires Node.js 18 or newer. From this directory, run:

```sh
npm start
```

Open `http://127.0.0.1:8080`. Enter the reader IP and port, then connect. The local server exchanges the configured IAM client credentials for an access token and proxies RFID API calls. The browser does not receive the client secret or access token.

The server listens on loopback only. Keep it local unless deployment is configured with appropriate access controls.

## Configuration

The local `.env` file contains the API and IAM settings. `.env` is excluded from source control; `.env.example` shows the expected variable names. The server caches IAM access tokens in memory until shortly before expiry.

`npm start` loads the TWCA CA chain from `certs/twca-ca-chain.pem` for Node's HTTPS requests. The bundle contains the issuer chain validated by Windows and excludes the server certificate. This keeps normal TLS certificate validation enabled. If the server certificate issuer changes, replace the bundle with the new trusted CA chain.

Automatic mode repeatedly reads inventory, selects each eligible tag by its TID, and writes the 24-zero EPC. It counts each successful API write for a distinct TID+EPC record once per run; records with missing TIDs and EPCs already set to zero are skipped. It clears the mask once after processing a scan batch. Manual mode supports inventory, tag masks, and writing one EPC per request. Batch writing is not available in the documented API.
