# RFID Reader Client Demo: Project Specification

This document describes the behavior implemented by the repository. It is based on the application source, configuration template, and RFID API guide. Update it when a user-visible workflow, endpoint, configuration setting, or system boundary changes.

## Purpose and boundaries

The application is a local browser client for one RFID reader session. It serves the frontend, authenticates users with the PCG Keycloak realm, and proxies RFID API operations through a server-side service account.

The browser never receives the RFID API client secret or either backend access token. Keycloak user authentication and RFID service authentication are separate flows with separate clients, tokens, and responsibilities.

## Runtime and layout

- Node.js 18 or newer; ECMAScript modules; no runtime package dependencies.
- `npm start` runs `start.mjs`, which starts `backend/server.mjs` and configures Node to trust `certs/twca-ca-chain.pem` when that certificate bundle is present.
- The HTTP server binds to `127.0.0.1` and defaults to port `8080`.
- Static frontend files are served through an explicit route allowlist in `StaticFileController`.
- Sessions, login transactions, the IAM service token, OIDC metadata, and signing keys are held in memory. Restarting the process clears these values and ends active app-side sessions.

```text
start.mjs
└── backend/server.mjs                 composition root and process startup
    ├── backend/config/app-config.mjs  environment loading and validation
    ├── backend/http/                   routing and HTTP response controllers
    └── backend/services/               OIDC, session, token, and RFID integrations

frontend/index.html                    page structure and accessible controls
frontend/styles.css                    responsive layout and light/dark themes
frontend/js/                           browser behavior modules
docs/                                  RFID API guide
specs/001-client-demo-app/              application spec, plan, and tasks
```

## Authentication and request flows

### Browser user sign-in

1. An unauthenticated browser request is redirected to `/auth/login`.
2. The backend discovers Keycloak metadata and creates an OpenID Connect Authorization Code request with PKCE, random state, nonce, and a browser-binding cookie.
3. Keycloak authenticates the user and redirects to the configured root callback.
4. The backend checks the transaction state and browser binding, exchanges the one-time code, validates the signed ID token, and fetches UserInfo.
5. A random opaque session ID is stored server-side and placed in an HTTP-only, `SameSite=Lax` cookie. The cookie is `Secure` when `OIDC_COOKIE_SECURE=true`.
6. `/auth/me` returns the user display name and profile claims to the signed-in browser. The profile dialog displays PCCUID, Username, Fullname, Email, and Employee Type when those claims are present.

The OIDC client is public: no OIDC client secret is configured or sent. The current local redirect URI is `http://127.0.0.1:8080/`.

### Sign-out

The browser submits `POST /auth/logout`. The backend checks the request origin, deletes the local session, clears its cookie, and redirects to the Keycloak end-session endpoint with the ID token hint and configured post-logout URI. Returning to the root then starts a new sign-in when no session exists.

### RFID service authentication

For each RFID API operation, the backend obtains a client-credentials access token from the configured IAM token endpoint. A cached token is reused until 60 seconds before its recorded expiry; token refresh is coalesced while a refresh is in progress. The token and RFID service-account secret stay on the server. The token is sent as a bearer token to the RFID API.

The RFID `connect` operation uses a fresh HTTP/TLS socket. It is not automatically replayed after a transport error because the upstream API may have established a reader session even if its response was lost. Transport errors identify whether the IAM token endpoint or the RFID operation failed.

## HTTP surface

| Route | Method | Authentication | Behavior |
|---|---|---|---|
| `/` and allowlisted frontend assets | `GET`, `HEAD` | App session | Serves the frontend with `no-store` caching. |
| `/auth/login` | `GET` | Public | Starts Keycloak login; supports `?prompt=login`. |
| configured OIDC root callback | `GET` | Login transaction | Completes code exchange and creates the app session. |
| `/auth/me` | `GET` | App session | Returns the current user and profile claims. |
| `/auth/logout` | `POST` | App session and same-origin check | Deletes local session and ends Keycloak SSO. |
| `/api/uhf/{operation}` | Operation-specific | App session and same-origin check | Proxies an allowlisted operation to the RFID API. |

Supported RFID operations and parameter contracts are specified in [`rfidapi.md`](../../docs/rfidapi.md). The backend validates the HTTP method per operation and forwards query parameters; these API methods do not use JSON request bodies.

## Browser features

- **Reader session:** accepts a reader IP and port, connects, displays the returned connection ID, controls reader RF power, and disconnects.
- **Automatic initialization:** repeatedly reads inventory; validates TID/EPC byte strings; skips invalid, already-zero, duplicate, and previously processed TID+EPC pairs; selects each eligible tag by TID; writes the 24-zero EPC; and clears the TID mask after each batch. The count advances only after a successful write. A mask-clear failure stops automatic mode.
- **Manual tools:** inventory read, one-EPC write, set mask, and clear mask. Memory-bank offsets and input constraints follow the RFID API guide.
- **Activity log:** shows recent API calls and browser-side results in reverse chronological order, up to 150 entries. Clearing the log affects only the current page.
- **Navigation:** sidebar menu pages can be opened as tabs and closed with keyboard controls.
- **Theme:** System, Light, and Dark options; preference is stored in browser local storage when available.
- **Profile:** reads the authenticated account data from `/auth/me` and renders the five supported fields in a dialog.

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
| `PORT` | No | `8080` | Local HTTP listening port. |
| `OIDC_ISSUER` | Yes | — | HTTPS Keycloak realm issuer. |
| `OIDC_CLIENT_ID` | Yes | — | Public OIDC client ID. |
| `OIDC_REDIRECT_URI` | Yes | — | Root callback URI; HTTP or HTTPS. |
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
| `backend/http/static-file-controller.mjs` | Serves allowlisted frontend assets. |
| `backend/services/oidc-provider-client.mjs` | OIDC discovery, PKCE exchange, ID-token validation, UserInfo, and logout URL. |
| `backend/services/auth-session-store.mjs` | In-memory sessions and short-lived login transactions. |
| `backend/services/access-token-provider.mjs` | Cached RFID service-account token acquisition. |
| `backend/services/fresh-http-request.mjs` | HTTP request helper that disables socket reuse for one-off requests. |
| `backend/services/rfid-api-client.mjs` | RFID operation methods and upstream response parsing. |
| `frontend/js/app.js` | Reader workflow, automatic/manual modes, masks, and page event wiring. |
| `frontend/js/api-client.js` | Browser-to-backend requests and request logging. |
| `frontend/js/activity-log.js` | Bounded activity log rendering. |
| `frontend/js/html-utils.js` | Shared HTML escaping for safe DOM string rendering. |
| `frontend/js/menu-tabs.js` | Sidebar navigation tabs and keyboard interaction. |
| `frontend/js/profile-menu.js` | Signed-in user menu and profile dialog. |
| `frontend/js/theme-manager.js` | Theme selection, system preference, and preference persistence. |
| `frontend/index.html` | UI markup and accessible control IDs. |
| `frontend/styles.css` | Layout, components, responsive rules, and themes. |

## Operational limitations

- The server is intended for local use and listens only on loopback. Remote deployment requires an explicit network and access-control design.
- App sessions and reader API sessions are in memory. A backend restart clears them; reader disconnect cleanup after abrupt process termination is not guaranteed by this client.
- The server-side reader API currently has a single application identity. The upstream API also limits active sessions by reader/client address; do not assume concurrent browser sessions can independently use the same reader.
- No automated test or build script is currently declared in `package.json`.
- A configured CA file is loaded by Node using `NODE_EXTRA_CA_CERTS`; Node's normal certificate validation remains enabled.
