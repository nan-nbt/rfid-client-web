# As-Built Plan: RFID Client Web App

**Status:** Reverse-engineered from the current implementation. This records the implemented architecture; it is not a pending implementation plan.

## Architecture

- Node.js 22.12+ ECMAScript modules; backend uses built-ins and the Vue client is bundled as static assets.
- Vue 3 single-file components and Vite provide the reactive frontend and production build.
- `start.mjs` launches `backend/server.mjs` and supplies the configured local CA bundle to Node TLS.
- `Dockerfile` builds the Vue bundle in a Node 24 stage and packages the backend into a non-root Node 24 runtime image with OpenJDK 21 copied from the internal Pou Chen JDK image for the Oracle JDBC bridge. All Docker image sources use internal Pou Chen registries; the build does not fetch OS packages from external Alpine mirrors. `compose.yaml` injects runtime environment settings, mounts the CA bundle read-only, and publishes the app only on host loopback for Nginx.
- `backend/server.mjs` composes configuration, authentication and RFID services, HTTP controllers, and the HTTP server. `HOST` defaults to loopback and is set to `0.0.0.0` only inside the container; Compose publishes its port on host loopback.
- `APP_BASE_PATH` scopes backend routes, auth cookies, and the OIDC callback. Vite uses the same path as its asset and browser API base when building the Docker image.
- `backend/config/` loads and validates environment settings.
- `backend/http/` routes requests, handles auth and API responses, and serves the built frontend bundle with path containment.
- `backend/services/` implements Keycloak OIDC, in-memory app sessions, RFID service-account token caching, and RFID API calls.
- `frontend/index.html` is the Vite entry; `frontend/styles.css` defines the shared design system; `frontend/js/` contains Vue components and composables; `frontend/dist/` contains generated assets served by Node.
- `frontend/js/components/ReaderSession.vue` provides separate READER SESSION and READER TUNNING cards in the animated drawer opened by the **Configurations** gear control at the bottom-right of the main content card, beside the global connection status. READER TUNNING waits two seconds for reader readiness, then reads current RF power and enabled antennas (1–16) sequentially to avoid concurrent reader commands, applies updated settings, and optionally saves them to the reader. The delay is a local compatibility choice based on the tested reader; its readiness timing is not guaranteed by the upstream API. The component also provides tab-scoped session restoration and a pre-disconnect cleanup hook for all three reader workflows.
- `frontend/js/components/SidebarNavigation.vue` renders the sidebar sections as independently collapsible navigation groups, expanded by default; the three Example Sections entries are placeholders, while the three Main Menus entries are implemented workflows.
- Tag Authorization inventory polling remains active while its page is hidden by navigation; the Stop control is available again when the page is reopened. Disconnect and page close stop the polling loop.
- Tag Authorization's successful-write cache is keyed by the source EPC snapshot and invalidated after confirmed Tag Initialization EPC writes; Tag Initialization's processed-pair cache is cleared on each new automatic run so changes made by the other workflow are evaluated against current inventory.
- Tag Initialization manual inventory includes a local Clear table control; clearing rows leaves active scanning and reader connection state unchanged. Its New EPC field is limited to 24 characters, shows a live entered-character count, and still requires exactly 24 hexadecimal characters to write.
- Automatic initialization starts with the `Scan 0 · --:--:--` caption; its Reset counters control beside Start/Stop clears the initialized count, latest inventory total, and scan number, restores that caption, and leaves the running state unchanged.
- `frontend/js/components/UserMenu.vue` provides the signed-in user menu, account profile and contact dialogs, theme preferences, and the persisted language selector.
- `frontend/js/composables/use-language.js` stores the selected interface language and supplies English, Bahasa Indonesia, and Simplified Chinese labels across the frontend.
- `frontend/js/components/GateAuthorizationPage.vue` implements the Tag Authorization workflow using the app-wide connection ID and browser API client; its barcode information table shows an animated loading indicator while Oracle data is being retrieved, and its **Export data** control exports the active mode's Scanned tags and Barcode information to separate worksheets. Written mode selects each TID+EPC record with a TID mask, writes the EPC, then clears the TID selector. RFID operations remain behind the existing authenticated server proxy.
- `frontend/js/components/VerificationTagPage.vue` implements the Tag Verification workflow for single-tag barcode/EPC verification by querying Oracle with the exact user-entered barcode, then making one manual inventory request even if the barcode query fails, and comparing its EPC with `RFID_CODE + DEM_MK` from the uniquely selected exact barcode row; it displays only those barcode-query rows, highlights a unique row even when its EPC fields are invalid, labels the barcode-entry section Query, identifies the scanned EPC as Tag EPC under a READER eyebrow with the shared outlined tag icon, presents concise single-line barcode details and one-tag inventory guidance, uses the shared Record: {count} table label, shares Tag Authorization table styling, and keeps its Activity Log separate. The Tag Verification overview explains that users scan a barcode, present one tag, and compare its EPC with Oracle RFID Code + DEM. It never polls or writes tags.
- `frontend/js/features/verification-tag-state.js` centralizes single-tag validation, exact barcode record selection, Stored EPC composition and EPC equality. The server-side barcode-information service supports this exact barcode lookup and the existing RFID Code lookup for Tag Authorization.
- `frontend/js/features/inventory-workbook.js` generates a dependency-free `.xlsx` workbook for browser-side data exports.
- `docs/dependency/rfidapi.md` is the vendor Windows UHF DLL manual; the application REST allowlist is implemented in `backend/services/rfid-api-client.mjs` and described in `spec.md`.

## Request boundaries

1. The browser signs users in through the public Keycloak client using Authorization Code with PKCE.
2. The backend validates the OIDC response and stores an opaque app session in an HTTP-only cookie.
3. Authenticated browser calls to `/api/uhf/{operation}` pass through the backend controller.
4. The backend obtains a separate client-credentials token and sends the RFID request with that bearer token.
5. Each browser feature uses its own API client instance, receives the RFID response envelope, and appends request results to its independent activity log.

## Configuration and runtime

All environment-specific endpoints, client identifiers, credentials, and session settings come from `.env` or process environment variables, with `.env.example` documenting the names and defaults. `APP_VERSION` is read by Vite at frontend build time and embedded in the sidebar version label; changing it requires rebuilding the frontend (including the Docker image). Sessions and token caches are process-local memory. In the Docker deployment, Compose passes `.env` values as runtime variables and mounts the trusted CA chain; secrets and certificates are excluded from the image build context.
