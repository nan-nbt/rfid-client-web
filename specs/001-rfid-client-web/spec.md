# RFID Client Web: Project Specification

This document describes the behavior implemented by the repository. It is based on the application source, configuration template, and app-specific REST operation allowlist. The vendor UHF DLL manual under `docs/dependency/` is a separate Windows interface. Update this specification when a user-visible workflow, endpoint, configuration setting, or system boundary changes.

## Purpose and boundaries

The application is a local browser client for one RFID reader session. It serves the frontend, authenticates users with the PCG Keycloak realm, and proxies RFID API operations through a server-side service account.

The browser never receives the RFID API client secret or either backend access token. Keycloak user authentication and RFID service authentication are separate flows with separate clients, tokens, and responsibilities.

## Runtime and layout

- Node.js 22.12 or newer; ECMAScript modules; backend uses built-in modules. The Docker runtime also installs OpenJDK 21, which the server uses to compile and run the Oracle JDBC bridge. The frontend uses Vue 3 and Vite, with the Vue runtime bundled into static assets.
- `npm start` runs `start.mjs`, which starts `backend/server.mjs`, configures Node to trust `certs/twca-ca-chain.pem` when that certificate bundle is present, and forwards one Ctrl+C/SIGINT or SIGTERM to the backend while waiting for its shutdown; the backend closes HTTP connections and the Oracle bridge, whose child process is terminated if it does not exit during bounded graceful-shutdown waits.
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
docs/dependency/rfidapi.md            vendor Windows UHF DLL manual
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

The login page's **Sign in with IAM** button links to `{APP_BASE_PATH}auth/login`, which starts the existing Keycloak Authorization Code with PKCE flow. The frontend first checks `{APP_BASE_PATH}auth/me`; only a successful authenticated response displays the application workflows. If sign-in fails during login setup or callback validation, the backend redirects to `{APP_BASE_PATH}?authError=1`; the Vue app renders the `SignInErrorPage` component from its public app shell, with a retry link to `{APP_BASE_PATH}auth/login`. When signed out, the backend serves only the login shell and its static assets publicly; RFID and barcode API routes continue to require an app session. The login and sign-in error pages use the same persisted System/Light/Dark theme and English/Bahasa Indonesia/Simplified Chinese language preferences. Both pages display the preferences below the login card with compact, consistent spacing; the error page also follows the login page's divider placement between its description and IAM button. Its favicon logo follows the signed-in home page's light/dark treatment, the IAM security note appears left-aligned below the sign-in button, and the footer displays the app name, repository creation year, copyright symbol, and build version. The login card uses balanced spacing between its header, copy, sign-in button, footer, and preference controls, including a more compact layout on mobile. The OIDC client is public: no OIDC client secret is configured or sent. The local default redirect URI is `http://127.0.0.1:8080/`; a mounted deployment uses the matching public base path.

### Sign-out

The browser submits `POST {APP_BASE_PATH}auth/logout`. The backend checks the request origin, deletes the local session, clears its base-path-scoped cookie, and redirects to the Keycloak end-session endpoint with the ID token hint and configured post-logout URI. Returning to the app base path then starts a new sign-in when no session exists.

### RFID service authentication

For each RFID API operation, the backend obtains a client-credentials access token from the configured IAM token endpoint. A cached token is reused until 60 seconds before its recorded expiry; token refresh is coalesced while a refresh is in progress. The token and RFID service-account secret stay on the server. The token is sent as a bearer token to the RFID API.

The RFID `connect` operation uses a fresh HTTP/TLS socket. It is not automatically replayed after a transport error because the upstream API may have established a reader session even if its response was lost. Transport errors identify whether the IAM token endpoint or the RFID operation failed.

## HTTP surface

`APP_BASE_PATH` scopes these routes. The app-server redirects a request to the slashless path immediately before a configured base path to its slash-terminated form.

| Route | Method | Authentication | Behavior |
|---|---|---|---|
| `{APP_BASE_PATH}` | `GET`, `HEAD` | Public login shell; app session for workflows | Serves the login page and its Vite assets without a session. `?authError=1` renders the frontend sign-in failure component. After `/auth/me` confirms a session, serves the authenticated application. The RFID and barcode APIs remain session-protected. |
| `{APP_BASE_PATH}auth/login` | `GET` | Public | Starts Keycloak login; supports `?prompt=login`. If login setup fails, redirects to `{APP_BASE_PATH}?authError=1`. |
| configured OIDC callback at `APP_BASE_PATH` | `GET` | Login transaction | Completes code exchange and creates the app session; on failure, redirects to `{APP_BASE_PATH}?authError=1`. |
| `{APP_BASE_PATH}auth/me` | `GET` | App session | Returns the current user and profile claims. |
| `{APP_BASE_PATH}auth/logout` | `POST` | App session and same-origin check | Deletes local session and ends Keycloak SSO. |
| `{APP_BASE_PATH}api/uhf/{operation}` | Operation-specific | App session and same-origin check | Proxies an allowlisted operation to the RFID API. Allowlisted methods: `connect` GET, `disconnect` GET, `power` GET/POST, `antenna` GET/POST, `inventory` GET, `write` POST, `mask` POST, `unmask` POST, and `designate` POST. Browser calls pass parameters in the query string. |
| `{APP_BASE_PATH}api/barcode-information?barcode=…` | `GET` | App session and same-origin check | Looks up one exact user-entered barcode (1–256 characters) in the server-side, read-only Oracle connection, restricted to configured brand and factory. |
| `{APP_BASE_PATH}api/barcode-information?rfidCode=…` | `GET` | App session and same-origin check | Looks up 20-character uppercase hexadecimal RFID codes for Tag Authorization in the server-side, read-only Oracle connection, restricted to configured brand and factory; accepts no more than 1,000 codes per request, queries batches of 500, and returns at most 2,000 rows. |

The client-side RFID REST operation/method allowlist is implemented in `backend/services/rfid-api-client.mjs`. The vendor UHF DLL manual at [`docs/dependency/rfidapi.md`](../../docs/dependency/rfidapi.md) describes a separate Windows interface; it is not the REST API contract used by this application.

## Browser features

The visible workflow names are **Tag Initialization**, **Tag Authorization**, and **Tag Verification**. Feature-spec filenames and historical task record content retain their original identifiers.

- **Reader session:** the **Configurations** gear control sits at the bottom-right of the main content card beside the global connection status. It opens an animated panel with reader connection controls in a READER SESSION card and RF power and antenna controls in a separate READER TUNNING card below. Current RF power and enabled antenna selection load when connected; power can be adjusted from 0–30 and antennas 1–16 can be selected, with optional persistence for both settings. The connection card accepts a reader IP and port, uses one Connect/Disconnect button according to connection state, displays the returned connection ID, and disconnects. The same connection ID is shared by Tag Initialization, Tag Authorization, and Tag Verification workflows.
- The active session ID appears in the Reader Session panel.
- **Automatic initialization:** repeatedly reads inventory; validates TID/EPC byte strings; skips invalid, already-zero, duplicate, and previously processed TID+EPC pairs within the current run; selects each eligible tag by TID; writes the 24-zero EPC; and clears the TID mask after each batch. A new Start clears the run's processed-pair cache so tags changed by another workflow can be initialized again. The caption starts at `Scan 0 · --:--:--`; Reset clears the initialized count, latest inventory total, and scan number, and restores that caption without starting or stopping the process. The count advances only after a successful write. A mask-clear failure stops automatic mode. Automatic initialization logs a no-tags-returned activity entry for every successful poll that returns an empty inventory; each manual Read tags action logs when no tags match the current inventory selection.
- **Tag Authorization:** uses the shared header reader session and provides four authorization switches and Read Only/Written inventory modes with independent Scanned tags and Barcode information state. Read Only displays the latest scan temporarily. Written displays only confirmed successful EPC writes and preserves them across scans and mode switches until the user clears that mode's table; barcode information corresponds to that mode's displayed tags. It displays 20-hex RFID Code values, the final four EPC characters, and each tag's scan timestamp in the Scanned tags table and exported worksheet, both under the Timestamp column. It supports clearing the active mode's inventory table and includes the shared Activity Log card with its clear function. Both modes query server-side Oracle `DEV_BARNO` data by RFID Code, restricted to configured `IDX_BRAND_NO` and `IDX_FACT_NO`; Oracle credentials and barcode rows stay on the server until returned to the authenticated browser. The table shows Barcode, Production Date, Spec, Spec Version, Article, Size, L/R, Scan Time, In/Out, Stock, Position, In/Out Date, RFID Code, and DEM with loading, error, and empty states; the loading state includes an animated spinner. Each mode logs a no-tags-returned entry for every successful poll that returns an empty result. Written mode maps switch values bottom-to-top as All Prohibited, Entrance Gate, Development Center, and Sample Room, processes inventory by TID+EPC, logs an activity entry for each scanned tag already carrying the selected suffix on every inventory poll before skipping it, and uses a TID mask to target each remaining tag before writing. It preserves the first 20 EPC characters and clears the TID selector after each write. It provides an **Export data** control that exports current Scanned tags and Barcode information to separate worksheets in one Excel workbook. A definitive HTTP 4xx write rejection with `success: false` (except authentication/origin failures 401/403 and timeout status 408) continues Written scanning for a later retry; transport errors, authentication/origin failures, timeout/408, server errors, malformed responses, and other uncertain outcomes stop scanning to avoid replaying a possibly completed write. Its Activity Log records a no-tags-detected entry for every successful inventory poll that returns empty data.mpty or after a new scan run starts. Inventory scanning continues while the page is hidden by navigation or its tab is closed; it stops only when the user selects Stop, disconnects the reader, or closes the application. Page navigation does not issue an implicit disconnect. See [`specs/004-tag-authorization/spec.md`](../004-tag-authorization/spec.md).
- **Tag Verification:** accepts a user-entered barcode, queries the server-side read-only Oracle endpoint by that exact barcode, and displays only the returned barcode-query rows. Each submission queries using the exact entered barcode and makes exactly one inventory request on the shared reader connection, even when the barcode lookup fails; a zero-tag result adds the existing no-tag guidance to the Activity Log; verification accepts exactly one valid 24-hex EPC. The reader's inventory EPC is displayed as Tag EPC under a READER eyebrow; the exact barcode-selected Oracle row's `RFID_CODE + DEM_MK` (`rfidCode + dem`) is displayed as Stored EPC. Verified requires exact EPC equality. The barcode-information endpoint supports both barcode lookups for Tag Verification and RFID Code lookups for Tag Authorization; credentials and Oracle access remain server-side. It displays the 14-column barcode table, verification result and its separate Activity Log, describes Oracle barcode details with concise single-line text, includes one-tag inventory guidance, and does not poll, write tags or accept multiple tags. The home overview includes Tag Verification guidance to scan a barcode, present one tag, and compare its EPC with Oracle `RFID Code + DEM`. See [`specs/005-tag-verification/spec.md`](../005-tag-verification/spec.md).
- **Manual tools:** inventory read, one-EPC write, set mask, clear mask, and a Clear table control for the displayed inventory rows. The New EPC input accepts up to 24 characters and shows its live entered-character count; writes still require exactly 24 hexadecimal characters. Clearing the table does not stop an active inventory scan; later scan results can repopulate it. The vendor UHF DLL manual in `docs/dependency/rfidapi.md` is not a reference for the REST-service parameter offsets or REST request fields.
- Each browser feature has its own Activity Log of recent API calls and browser-side results in reverse chronological order, up to 150 entries; clearing one log does not change the others. The shared activity recorder accepts `{ kind, detail, duration?, success? }` entries and normalizes them into timestamped display records; reader events and page events use the same structured shape. Backend operational diagnostics use a shared JSON-line logger with `info`, `warn`, and `error` methods; it does not log credentials or tokens. Empty inventory responses are also logged as no-tags-detected events: automatic polling and each Tag Authorization mode log on every empty inventory poll, while manual Tag Initialization reads log each empty result, and Tag Verification logs each zero-tag transaction; malformed inventory responses and failed inventory lookups are recorded as unknown errors, not zero-tag events. Tag Verification result descriptions do not include RFID EPC or Oracle result values. The repository may include focused Node.js tests alongside application source; there is no top-level `npm test` script, so run available test files directly with `node --test`.
- **Navigation:** the sidebar has three placeholder pages under **Example Sections** and three implemented workflows under **Main Menus**. Navigation sections can be independently collapsed or expanded; both start expanded. Workflow pages open as tabs and can be closed with keyboard controls.
- **Theme:** System, Light, and Dark options; preference is stored in browser local storage when available. The same selector is available on the signed-out login page.
- **Language:** English, Bahasa Indonesia, and Simplified Chinese are selectable below Theme in the signed-in user menu. The selection is saved in browser local storage and applies to navigation, reader controls, workflows, help, and activity-log labels. The login page exposes the same saved language selector and localizes its sign-in text.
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
| `APP_VERSION` | No | `3.1.0` | Version text displayed in the sidebar. Vite embeds it at build time; rebuild the frontend after changing it. |
| `OIDC_ISSUER` | Yes | — | HTTPS Keycloak realm issuer. |
| `OIDC_CLIENT_ID` | Yes | — | Public OIDC client ID. |
| `OIDC_REDIRECT_URI` | Yes | — | OIDC callback URI; its path must match `APP_BASE_PATH`. |
| `OIDC_USERINFO_ENDPOINT` | No | Provider metadata value | Optional explicit HTTPS UserInfo endpoint. |
| `OIDC_SCOPES` | No | `openid profile email` | OIDC scopes; must include `openid`. |
| `OIDC_SESSION_TTL_SECONDS` | No | `28800` | In-memory app session lifetime, from 60 through 86400 seconds. |
| `OIDC_COOKIE_NAME` | No | `rfid_session` | Name of the HTTP-only app session cookie. |
| `OIDC_COOKIE_SECURE` | No | `false` | Add the cookie `Secure` attribute when set to `true`. |
| `DB_DRIVER` | No | `oracle-jdbc-bridge` | Server-side JDBC bridge used for barcode-information lookups. |
| `DB_JAVA_COMMAND` | No | `java` | Java runtime command used by the server-side bridge. |
| `DB_JAVAC_COMMAND` | No | `javac` | Java compiler command used by the server-side bridge. |
| `DB_JDBC_DRIVER_JAR` | Yes | — | Absolute path to the Oracle JDBC JAR; mounted read-only in Docker and never copied into the image. |
| `DB_PROTOCOL` | No | `TCP` | Validated for supported characters but not consumed by the Oracle bridge; the bridge currently always builds a thin TCP JDBC URL. |
| `DB_HOST` | Yes | — | Oracle database host. |
| `DB_PORT` | No | `1521` | Oracle listener port. |
| `DB_SERVICE_NAME` or `DB_SID` | Yes | — | Oracle database service name (preferred) or SID. |
| `DB_USERNAME` | Yes | — | Oracle read-only account name. |
| `DB_PASSWORD` | Yes | — | Oracle read-only account password. |
| `IDX_BRAND_NO` | Yes | — | Brand used to scope RFID barcode lookups. |
| `IDX_FACT_NO` | Yes | — | Factory used to scope RFID barcode lookups. |

The config loader supports simple `KEY=value` lines and single- or double-quoted values. It does not implement shell interpolation or multiline values.

## Source map

| Location | Responsibility |
|---|---|
| `start.mjs` | Starts the backend child process and configures the local CA bundle. |
| `backend/server.mjs` | Creates configuration, services, controllers, HTTP server, and shared operational logger. |
| `backend/config/app-config.mjs` | Loads `.env`, applies defaults, and validates configuration. |
| `backend/http/app-server.mjs` | Routes requests and enforces app-session access. |
| `backend/http/auth-controller.mjs` | Login, callback, current-user, logout, cookie, and same-origin handling. |
| `backend/http/rfid-api-controller.mjs` | Validates browser API requests and returns upstream results/errors. |
| `backend/http/static-file-controller.mjs` | Serves the built frontend bundle with path containment, MIME types, and immutable caching for hashed assets. |
| `backend/services/oidc-provider-client.mjs` | OIDC discovery, PKCE exchange, ID-token validation, UserInfo, and logout URL. |
| `backend/services/auth-session-store.mjs` | In-memory sessions and short-lived login transactions. |
| `backend/services/logger.mjs` | Injectable JSON-line logger for backend operational messages. |
| `backend/tests/logger.test.mjs` | Focused tests for structured backend log records and reserved fields. |
| `backend/services/access-token-provider.mjs` | Cached RFID service-account token acquisition. |
| `backend/services/fresh-http-request.mjs` | HTTP request helper that disables socket reuse for one-off requests. |
| `backend/services/rfid-api-client.mjs` | RFID operation methods and upstream response parsing. |
| `backend/services/oracle-barcode-lookup.mjs` | Authenticated barcode/RFID-Code endpoint validation and Java/JDBC process lifecycle. |
| `backend/services/oracle-jdbc-bridge/OracleBarcodeBridge.java` | Parameterized, read-only, brand/factory-scoped barcode or RFID-Code Oracle query and JSON bridge protocol. |
| `vite.config.js` | Vue plugin, frontend root, production build output, and build-time app version injection. |
| `frontend/js/App.vue` | Top-level page composition, login-session check, navigation tabs, reader session state, and API client wiring. |
| `frontend/js/components/LoginPage.vue` | Signed-out IAM login page with a theme-aware app favicon, build version footer, and persistent theme/language selectors below the sign-in card; links to the existing Keycloak login endpoint. |
| `frontend/js/components/SignInErrorPage.vue` | Theme-aware and localized sign-in failure page, with a retry link to the existing Keycloak login endpoint. |
| `frontend/js/composables/use-api-client.js` | Browser-to-backend requests and bounded activity state; App creates separate instances for Reader Session and each feature page. |
| `frontend/js/features/activity-log.js` | Shared activity-entry validation, normalization, and newest-first bounded-list helpers. |
| `frontend/tests/activity-log.test.js` | Focused tests for activity entries and isolated per-client logs. |
| `frontend/js/composables/use-language.js` | Persisted interface language and translated frontend strings. |
| `frontend/js/features/authorization-inventory-state.js` | Independent Read Only/Written inventory and barcode lookup state for Tag Authorization. |
| `frontend/js/features/barcode-display.js` | Safe display fallback for missing Oracle values. |
| `frontend/js/features/inventory-workbook.js` | Dependency-free Excel workbook generation for Tag Authorization exports. |
| `frontend/js/components/SidebarNavigation.vue` | Sidebar navigation and page selection. |
| `frontend/js/components/UserMenu.vue` | Signed-in user menu, profile and contact dialogs, and theme preferences. |
| `frontend/js/components/ReaderSession.vue` | Reader connection, disconnection, and RF power controls. |
| `frontend/js/components/TagInitializationPage.vue` | Tag Initialization: automatic initialization, manual inventory/mask/write tools, and activity log composition. |
| `frontend/js/components/TagAuthorizationPage.vue` | Tag Authorization workflow using the app-wide reader connection, separate Read Only/Written inventory, and export controls. |
| `frontend/js/components/TagVerificationPage.vue` | Tag Verification: single-tag barcode-to-EPC verification page with status and isolated activity log. |
| `frontend/js/features/tag-verification-state.js` | Single-tag parsing, exact Oracle barcode row selection, EPC composition and equality check. |
| `frontend/js/components/ActivityLog.vue` | Reactive activity log rendering. |
| `frontend/js/main.js` | Vue application entry point. |
| `frontend/index.html` | Vite HTML entry point. |
| `frontend/styles.css` | Layout, components, responsive rules, and themes. |

## Operational limitations

- The local Node server defaults to loopback. In Docker deployment, the existing HTTPS reverse proxy routes the selected base path to the container through a loopback-only published port and preserves the public host header.
- The server-side Oracle JDBC connection uses a configured read-only database account, enforces brand/factory scoping, and returns no more than 2,000 rows per lookup. Docker deployment requires Java plus a read-only mount for the Oracle JDBC driver JAR, which is not bundled in the application image.
- App sessions and reader API sessions are in memory. A backend restart clears them; reader disconnect cleanup after abrupt process termination is not guaranteed by this client.
- The server-side reader API currently has a single application identity. The upstream API also limits active sessions by reader/client address; do not assume concurrent browser sessions can independently use the same reader.
- Focused Node.js tests under `frontend/tests/` and `backend/tests/` cover activity-entry normalization, isolated browser log state, empty-inventory activity behavior, and backend JSON-line logging. The repository has no top-level `npm test` script; run these tests directly with `node --test`. End-to-end RFID reader integration tests are not maintained.
