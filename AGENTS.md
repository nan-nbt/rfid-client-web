# Repository instructions

Follow these rules for all changes in this repository. Project principles are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md); the application spec and as-built plan are in [`specs/001-rfid-client-web/`](specs/001-rfid-client-web/spec.md). The client-side RFID REST operation/method allowlist is implemented in `backend/services/rfid-api-client.mjs`; [`docs/dependency/rfidapi.md`](docs/dependency/rfidapi.md) is a vendor Windows UHF DLL manual, not that REST contract.

## Project structure

- Keep browser code in `frontend/` and server code in `backend/`.
- Keep process startup and dependency wiring in `start.mjs` and `backend/server.mjs` respectively.
- Keep HTTP routing and response handling in `backend/http/`; keep external-service and domain logic in `backend/services/`; keep environment parsing and validation in `backend/config/`.
- Keep browser features in focused Vue single-file components and composables under `frontend/js/`. `App.vue` should compose features rather than absorb unrelated UI and service responsibilities.
- Serve only Vite's generated `frontend/dist/` bundle; keep path containment checks in `StaticFileController` and never expose frontend source files.
- Keep Docker images free of `.env` files, private keys, and certificate bundles. Supply runtime settings and the trusted CA chain through environment configuration and read-only mounts; publish the app port on loopback when Nginx is the host reverse proxy.
- Organize Spec Kit work under `specs/<three-digit-number>-<short-name>/`; keep `spec.md`, `plan.md`, and `tasks.md` aligned as work progresses.

## Behavior and integration boundaries

- Keep public Keycloak user authentication separate from RFID API service-account authentication. Never send the RFID service-account secret or its access token to browser code.
- Read client settings from environment configuration. Never hardcode credentials, tokens, or environment-specific client values in source files.
- Preserve Authorization Code with PKCE, state, nonce, ID-token signature/claim validation, same-origin checks, and HTTP-only session cookies when changing authentication code.
- Keep the current RFID REST operation/method allowlist aligned with `backend/services/rfid-api-client.mjs` and its request validation; do not treat the vendor UHF DLL manual under `docs/dependency/` as the REST contract.
- Treat RFID connect and tag-write operations as potentially state-changing. Do not automatically replay them after an ambiguous network failure without a documented idempotency guarantee from the API.
- Preserve TLS certificate verification. Do not add insecure TLS modes or disable certificate checks to work around connectivity issues.
- Keep sessions and credentials server-side. Do not log secrets, bearer tokens, authorization codes, or complete cookies.

## Code quality

- Prefer small classes or functions with one clear responsibility and descriptive names.
- Use Vue 3 and Vite for browser code. Keep the backend on Node built-ins unless a dependency has a clear, documented need.
- Centralize configuration defaults and validation in `AppConfig`; do not read environment variables throughout application logic.
- Validate and encode data at system boundaries. Escape user- or API-provided values before inserting them into HTML.
- Keep HTTP status codes and response envelopes consistent with existing helpers.
- Avoid unrelated changes to UI behavior, API contracts, and configuration names during refactors.

## Documentation and delivery

- Update `specs/001-rfid-client-web/spec.md` and its as-built `plan.md` when application behavior or architecture changes.
- Keep RFID REST behavior documented in the application specification and aligned with the backend allowlist. Update the vendor DLL manual under `docs/dependency/` only if that upstream manual changes; keep app-specific behavior in the project specification.
- Keep `.env.example` complete and secret-free whenever configuration changes.
- Keep `README.md` focused on setup and a short project overview; link to detailed specifications instead of duplicating them.
- Do not claim a check was run unless it was actually run. Document known validation gaps and operational limitations plainly.
