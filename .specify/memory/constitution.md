# RFID Client Web Project Constitution

## Principles

1. **Keep clear boundaries.** Keep browser code in `frontend/`; keep server code in `backend/`; separate HTTP controllers, services, and configuration.
2. **Protect credentials.** Keep RFID service-account credentials and tokens on the server. Read environment-specific settings from configuration, not source constants.
3. **Preserve the authentication boundary.** Keep public Keycloak user sign-in separate from RFID service-account authentication. Preserve PKCE, state, nonce, ID-token validation, same-origin checks, and HTTP-only session cookies.
4. **Respect upstream contracts.** Keep the app's RFID REST operation/method allowlist aligned with `backend/services/rfid-api-client.mjs`; the vendor UHF DLL manual in `docs/dependency/rfidapi.md` is a different interface. Treat connect and write operations as state-changing; do not replay them after ambiguous network failures without an upstream idempotency guarantee.
5. **Keep transport secure.** Preserve normal TLS verification. Never disable certificate checks to work around connectivity problems.
6. **Document the system.** Keep the feature spec and as-built plan aligned with behavior. Record implementation tasks in the feature's `tasks.md` and keep status current.
7. **Prefer maintainable changes.** Use focused Vue components and composables with clear responsibilities. Keep the backend on Node.js built-ins unless an external dependency has a documented need.

## Spec Kit workflow

- Store project-wide principles in this file.
- Store each feature in `specs/<three-digit-number>-<short-name>/` with `spec.md`, `plan.md`, and `tasks.md` as the work proceeds.
- Write user needs and acceptance criteria in `spec.md`; write technical decisions in `plan.md`; track ordered implementation work in `tasks.md`.
- For the existing application baseline, label reverse-engineered implementation notes as as-built documentation rather than future work.
- Update `AGENTS.md` when repository-wide implementation rules change.
