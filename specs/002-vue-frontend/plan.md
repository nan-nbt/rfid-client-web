# Vue Frontend Refactor Plan

## Architecture

- Vue 3 provides reactive state and single-file components for the browser UI.
- Vite and `@vitejs/plugin-vue` compile the frontend into static files under `frontend/dist/`.
- Components under `frontend/js/components/` own sidebar navigation, account menu/profile, reader controls, mass-batch operations, and activity rendering.
- `frontend/js/composables/use-api-client.js` centralizes authenticated same-origin RFID requests and bounded activity entries.
- The backend remains framework-free and uses Node built-ins. `StaticFileController` serves only its configured build directory, checks resolved paths stay within it, and caches hashed build assets.
- Production builds are generated before deployment; the Node backend continues to bind to loopback and preserve the Keycloak/RFID authentication separation.

## Runtime requirements

Vite 8 requires Node.js 20.19+ or 22.12+; this project declares Node.js 22.12+ as its supported minimum. The Vue runtime is included in the built browser bundle and is not loaded by the backend process.
