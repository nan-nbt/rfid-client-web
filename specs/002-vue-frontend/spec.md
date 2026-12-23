# Vue Frontend Refactor

## Goal

Replace the hand-wired browser UI with a component-based frontend framework while preserving the reader workflows, authentication boundary, appearance, and keyboard-accessible navigation.

## User requirements

- Keep the existing Keycloak sign-in, user profile, sign-out, and theme behavior.
- Keep reader connect/disconnect, RF power, manual inventory/mask/write, automatic zero-EPC initialization, and request activity behavior.
- Keep the Node backend and server-side RFID service-account flow unchanged.
- Keep browser source separate from generated production assets so the backend serves only the built frontend.

The implementation now also includes Gate Authorization Tag and Verification Tag, the shared reader configuration/activity panel, and independently scoped server-side Oracle barcode lookup. See the project as-built specification for current full application behavior; the acceptance criteria below record the Vue migration outcome. The retained test coverage includes only the shared language composable; there are no dedicated Vue component or workflow tests.

- The frontend is built from Vue components using a supported Vite build.
- Existing reader and account flows remain represented in focused components and composables.
- `npm run build` creates a static frontend bundle under `frontend/dist/`.
- The backend serves only that generated directory, with path containment checks and correct content types.
- Deployment documentation tells operators to build the frontend before starting the server and identifies the required Node version.
