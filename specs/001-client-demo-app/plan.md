# As-Built Plan: Client Demo App

**Status:** Reverse-engineered from the current implementation. This records the implemented architecture; it is not a pending implementation plan.

## Architecture

- Node.js 18+ ECMAScript modules; no runtime package dependencies.
- `start.mjs` launches `backend/server.mjs` and supplies the configured local CA bundle to Node TLS.
- `backend/server.mjs` composes configuration, authentication and RFID services, HTTP controllers, and the loopback HTTP server.
- `backend/config/` loads and validates environment settings.
- `backend/http/` routes requests, handles auth and API responses, and serves an explicit frontend asset allowlist.
- `backend/services/` implements Keycloak OIDC, in-memory app sessions, RFID service-account token caching, and RFID API calls.
- `frontend/index.html` and `frontend/styles.css` define the UI; `frontend/js/` contains browser app and feature modules.
- `docs/rfidapi.md` records the upstream API contract; `spec.md` records application requirements and behavior.

## Request boundaries

1. The browser signs users in through the public Keycloak client using Authorization Code with PKCE.
2. The backend validates the OIDC response and stores an opaque app session in an HTTP-only cookie.
3. Authenticated browser calls to `/api/uhf/{operation}` pass through the backend controller.
4. The backend obtains a separate client-credentials token and sends the RFID request with that bearer token.
5. The browser receives the RFID API response envelope and appends request results to its activity log.

## Configuration and runtime

All environment-specific endpoints, client identifiers, credentials, and session settings come from `.env` or process environment variables, with `.env.example` documenting the names and defaults. The server binds to `127.0.0.1`; sessions and token caches are process-local memory.
