# RFID Client Web: Project Specification

This document describes the behavior implemented by the repository. It is based on the application source, configuration template, and RFID API guide. Update it when a user-visible workflow, endpoint, configuration setting, or system boundary changes.

## Purpose and boundaries

The application is a local browser client for one RFID reader session. It serves the frontend, authenticates users with the PCG Keycloak realm, and proxies RFID API operations through a server-side service account.

The browser never receives the RFID API client secret or either backend access token. Keycloak user authentication and RFID service authentication are separate flows with separate clients, tokens, and responsibilities.

## Runtime and layout

- Node.js 22.12 or newer; ECMAScript modules; backend uses built-in modules. The frontend uses Vue 3 and Vite, with the Vue runtime bundled into static assets.
- `npm start` runs `start.mjs`, which starts `backend/server.mjs` and configures Node to trust `certs/twca-ca-chain.pem` when that certificate bundle is present.
- The HTTP server defaults to `127.0.0.1:8080`. `HOST` and `PORT` configure the bind address; the Docker deployment listens on the container interface and publishes the port only on host loopback behind a reverse proxy.
- `APP_BASE_PATH` defaults to `/` and can mount the frontend, auth routes, and API routes under a path such as `/rfid-client-web/`.
- Static frontend files are served from the Vite build directory through `StaticFileController`, which enforces path containment.
- Sessions, login transactions, the IAM service token, OIDC metadata, and signing keys are held in memory. Restarting the process clears these values and ends active app-side sessions.

```text
start.mjs
└── backend/server.mjs                 composition root and process startup
    ├── backend/config/app-config.mjs  environment loading and validation
    ├── backend/http/                   routing and HTTP response controllers
    └── backend/services/               OIDC, session, token, and RFID integrations

frontend/index.html                    Vite HTML entry point
frontend/styles.css                    responsive layout and light/dark themes
frontend/js/                           Vue app, components, and composables
frontend/public/                       static assets copied to the production bundle
frontend/dist/                         generated production assets served by Node
docs/                                  RFID API guide
specs/001-rfid-client-web/              application spec, plan, and tasks
```

## Authentication and request flows

### Browser user sign-in

1. An unauthenticated browser request is redirected to `{APP_BASE_PATH}auth/login`.
2. The backend discovers Keycloak metadata and creates an OpenID Connect Authorization Code request with PKCE, random state, nonce, and a browser-binding cookie.
3. Keycloak authenticates the user and redirects to the configured callback at `APP_BASE_PATH`.
4. The backend checks the transaction state and browser binding, exchanges the one-time code, validates the signed ID token, and fetches UserInfo.
5. A random opaque session ID is stored server-side and placed in an HTTP-only, `SameSite=Lax` cookie. The cookie is `Secure` when `OIDC_COOKIE_SECURE=true`.
6. `{APP_BASE_PATH}auth/me` returns the user display name and profile claims to the signed-in browser. The profile dialog displays PCCUID, Username, Fullname, Email, and Employee Type when those claims are present.

The OIDC client is public: no OIDC client secret is configured or sent. The local default redirect URI is `http://127.0.0.1:8080/`; a mounted deployment uses the matching public base path.

### Sign-out

The browser submits `POST {APP_BASE_PATH}auth/logout`. The backend checks the request origin, deletes the local session, clears its base-path-scoped cookie, and redirects to the Keycloak end-session endpoint with the ID token hint and configured post-logout URI. Returning to the app base path then starts a new sign-in when no session exists.

### RFID service authentication

For each RFID API operation, the backend obtains a client-credentials access token from the configured IAM token endpoint. A cached token is reused until 60 seconds before its recorded expiry; token refresh is coalesced while a refresh is in progress. The token and RFID service-account secret stay on the server. The token is sent as a bearer token to the RFID API.

The RFID `connect` operation uses a fresh HTTP/TLS socket. It is not automatically replayed after a transport error because the upstream API may have established a reader session even if its response was lost. Transport errors identify whether the IAM token endpoint or the RFID operation failed.

## HTTP surface

| Route | Method | Authentication | Behavior |
|---|---|---|---|
| `{APP_BASE_PATH}` and frontend assets | `GET`, `HEAD` | App session | Serves the frontend with `no-store` caching. |
| `{APP_BASE_PATH}auth/login` | `GET` | Public | Starts Keycloak login; supports `?prompt=login`. |
| configured OIDC callback at `APP_BASE_PATH` | `GET` | Login transaction | Completes code exchange and creates the app session. |
| `{APP_BASE_PATH}auth/me` | `GET` | App session | Returns the current user and profile claims. |
| `{APP_BASE_PATH}auth/logout` | `POST` | App session and same-origin check | Deletes local session and ends Keycloak SSO. |
| `{APP_BASE_PATH}api/uhf/{operation}` | Operation-specific | App session and same-origin check | Proxies an allowlisted operation to the RFID API. |

Supported RFID operations and parameter contracts are specified in [`rfidapi.md`](../../docs/rfidapi.md). The backend validates the HTTP method per operation and forwards query parameters; these API methods do not use JSON request bodies.

## Browser features

- **Reader session:** a gear Configuration toggle at the bottom of the main frame sits beside the global connection status and opens a smoothly animated, layered panel. The panel presents the reader connection controls in a READER SESSION card and RF power and antenna controls in a separate READER TUNNING card below it. The current RF power and enabled antenna selection load when connected; power can be adjusted from 0–30 and antennas 1–16 can be selected, with optional persistence for both settings. The connection card accepts a reader IP and port, uses one Connect/Disconnect button according to connection state, displays the returned connection ID, and disconnects. The same connection ID is shared by both reader workflows.
- The active session ID appears in the Reader Session panel.
- **Automatic initialization:** repeatedly reads inventory; validates TID/EPC byte strings; skips invalid, already-zero, duplicate, and previously processed TID+EPC pairs within the current run; selects each eligible tag by TID; writes the 24-zero EPC; and clears the TID mask after each batch. A new Start clears the run's processed-pair cache so tags changed by another workflow can be initialized again. The caption starts at `Scan 0 · --:--:--`; Reset clears the initialized count, latest inventory total, and scan number, and restores that caption without starting or stopping the process. The count advances only after a successful write. A mask-clear failure stops automatic mode.
- **Gate Authorization Tag:** uses the shared header reader session and provides four authorization switches and Read Only/Written inventory modes. It displays 20-hex RFID Code values and the final four EPC characters, supports clearing the inventory table, and includes the shared Activity Log card with its clear function. Written mode maps switch values bottom-to-top as All Prohibited, Entrance Gate, Development Center, and Sample Room, processes inventory by TID+EPC, skips tags already carrying the selected suffix, and uses a TID mask to target each remaining tag before writing. It preserves the first 20 EPC characters and clears the TID selector after each write. A write error stops automatic scanning to avoid replaying a possibly completed write. Inventory scanning continues across page navigation and stops when the page is closed or the reader disconnects. See [`specs/004-gate-authorization-tag/spec.md`](../004-gate-authorization-tag/spec.md).
- **Manual tools:** inventory read, one-EPC write, set mask, clear mask, and a Clear table control for the displayed inventory rows. Clearing the table does not stop an active inventory scan; later scan results can repopulate it. Memory-bank offsets and input constraints follow the RFID API guide.
- **Activity logs:** Reader Session, Mass Batch Initialize Tag, and Gate Authorization Tag each have a separate log of recent API calls and browser-side results in reverse chronological order, up to 150 entries. Clearing one log does not change the others.
- **Navigation:** sidebar sections can be independently collapsed or expanded from their headings; both sections start expanded. Menu pages can be opened as tabs and closed with keyboard controls.
- **Theme:** System, Light, and Dark options; preference is stored in browser local storage when available.
- **Language:** English, Bahasa Indonesia, and Simplified Chinese are selectable below Theme in the signed-in user menu. The selection is saved in browser local storage and applies to navigation, reader controls, workflows, help, and activity-log labels.
- **Account:** reads the authenticated account data from `/auth/me` and renders the five supported fields in a dialog.
- **Contact information and help:** the signed-in user menu includes Support contact and Help items below Theme. Support contact opens the contact details dialog; Help opens a quick-start dialog for reader setup, workflows, and activity logs.

## Configuration reference

Copy `.env.example` to `.env`. Values already supplied by the process environment take precedence over values in `.env`. The checked-in example contains placeholders and public client settings; keep real service credentials in the ignored `.env` file or the deployment secret store.

| Variable | Required | Default | Purpose |
|---|---:|---|---|
| `RFID_API_BASE_URL` | Yes | — | RFID API origin/base path. |
| `IAM_TOKEN_URL` | Yes | — | Service-account OAuth token endpoint. |
| `IAM_CLIENT_ID` | Yes | — | RFID API service-account client ID. |
| `IAM_CLIENT_SECRET` | Yes | — | RFID API service-account secret. |
| `IAM_GRANT_TYPE` | No | `client_credentials` | OAuth grant used for the RFID service account. |
| `IAM_SCOPE` | No | `email profile` | Scope submitted to the service-account token endpoint. |
| `PORT` | No | `8080` | HTTP listening port. |
| `HOST` | No | `127.0.0.1` | HTTP bind address; Docker Compose overrides this inside the container. |
| `APP_BASE_PATH` | No | `/` | Slash-delimited mount path for frontend, auth, and API routes; must end with `/`. |
| `OIDC_ISSUER` | Yes | — | HTTPS Keycloak realm issuer. |
| `OIDC_CLIENT_ID` | Yes | — | Public OIDC client ID. |
| `OIDC_REDIRECT_URI` | Yes | — | OIDC callback URI; its path must match `APP_BASE_PATH`. |
| `OIDC_USERINFO_ENDPOINT` | No | Provider metadata value | Optional explicit HTTPS UserInfo endpoint. |
| `OIDC_SCOPES` | No | `openid profile email` | OIDC scopes; must include `openid`. |
| `OIDC_SESSION_TTL_SECONDS` | No | `28800` | In-memory app session lifetime, from 60 through 86400 seconds. |
| `OIDC_COOKIE_NAME` | No | `rfid_session` | Name of the HTTP-only app session cookie. |
| `OIDC_COOKIE_SECURE` | No | `false` | Add the cookie `Secure` attribute when set to `true`. |

The config loader supports simple `KEY=value` lines and single- or double-quoted values. It does not implement shell interpolation or multiline values.

## Source map

| Location | Responsibility |
|---|---|
| `start.mjs` | Starts the backend child process and configures the local CA bundle. |
| `backend/server.mjs` | Creates configuration, services, controllers, and HTTP server. |
| `backend/config/app-config.mjs` | Loads `.env`, applies defaults, and validates configuration. |
| `backend/http/app-server.mjs` | Routes requests and enforces app-session access. |
| `backend/http/auth-controller.mjs` | Login, callback, current-user, logout, cookie, and same-origin handling. |
| `backend/http/rfid-api-controller.mjs` | Validates browser API requests and returns upstream results/errors. |
| `backend/http/static-file-controller.mjs` | Serves the built frontend bundle with path containment, MIME types, and immutable caching for hashed assets. |
| `backend/services/oidc-provider-client.mjs` | OIDC discovery, PKCE exchange, ID-token validation, UserInfo, and logout URL. |
| `backend/services/auth-session-store.mjs` | In-memory sessions and short-lived login transactions. |
| `backend/services/access-token-provider.mjs` | Cached RFID service-account token acquisition. |
| `backend/services/fresh-http-request.mjs` | HTTP request helper that disables socket reuse for one-off requests. |
| `backend/services/rfid-api-client.mjs` | RFID operation methods and upstream response parsing. |
| `vite.config.js` | Vue plugin, frontend root, and production build output. |
| `frontend/js/App.vue` | Top-level page composition, navigation tabs, reader session state, and API client wiring. |
| `frontend/js/composables/use-api-client.js` | Browser-to-backend requests and bounded activity state; App creates separate instances for Reader Session and each feature page. |
| `frontend/js/components/SidebarNavigation.vue` | Sidebar navigation and page selection. |
| `frontend/js/components/UserMenu.vue` | Signed-in user menu, profile and contact dialogs, and theme preferences. |
| `frontend/js/components/ReaderSession.vue` | Reader connection, disconnection, and RF power controls. |
| `frontend/js/components/MassBatchPage.vue` | Automatic initialization, manual inventory/mask/write tools, and activity log composition. |
| `frontend/js/components/GateAuthorizationPage.vue` | Separate reader connection, gate authorization switches, inventory display, and read/write modes. |
| `frontend/js/components/ActivityLog.vue` | Reactive activity log rendering. |
| `frontend/js/main.js` | Vue application entry point. |
| `frontend/index.html` | Vite HTML entry point. |
| `frontend/styles.css` | Layout, components, responsive rules, and themes. |

## Operational limitations

- The local Node server defaults to loopback. In Docker deployment, the existing HTTPS reverse proxy routes the selected base path to the container through a loopback-only published port and preserves the public host header.
- App sessions and reader API sessions are in memory. A backend restart clears them; reader disconnect cleanup after abrupt process termination is not guaranteed by this client.
- The server-side reader API currently has a single application identity. The upstream API also limits active sessions by reader/client address; do not assume concurrent browser sessions can independently use the same reader.
- `npm run build` creates the frontend bundle in `frontend/dist/`; production startup requires this build output.
- A configured CA file is loaded by Node using `NODE_EXTRA_CA_CERTS`; Node's normal certificate validation remains enabled.
