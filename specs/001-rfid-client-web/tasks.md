# Baseline Tasks: RFID Client Web App

**Status:** Completed baseline inventory. These checkboxes record the reverse-engineering work captured by `spec.md` and `plan.md`; they are not a queue of implementation tasks.

- [x] Map the application directories and runtime entry points.
- [x] Document user sign-in, session, logout, and RFID service-account boundaries.
- [x] Record the browser reader, manual tools, automatic initialization, theme, profile, and activity-log behavior.
- [x] Inventory HTTP routes, environment configuration, and operational limitations.
- [x] Link the vendor UHF DLL reference and repository maintenance guidance; distinguish it from the app's RFID REST interface.

## Feature branch: IAM login page

- [x] Add the signed-out IAM login page and link its button to the existing Keycloak sign-in flow.
- [x] Serve the login shell and Vite assets without a session while keeping RFID and barcode API routes protected.
- [x] Update the as-built specification and plan; verify the backend tests, frontend production build, and local signed-out HTTP flow.

## Login page preferences refinement

- [x] Use the existing app favicon in the login header.
- [x] Add persisted System/Light/Dark and English/Bahasa Indonesia/Simplified Chinese selectors to the login screen and localize its copy.
- [x] Verify focused login-page tests, backend routing tests, frontend production build, and served local login page.

## Login page footer and sign-in note refinement

- [x] Show the left-aligned IAM security note below the sign-in button with balanced spacing; show the app name, repository creation year (2026), and copyright symbol in the footer.
- [x] Verify focused login-page tests, backend tests, production build, and locally served login page.

## Frontend sign-in error page

- [x] Add a localized Vue sign-in error component using shared login-page styling, divider placement, persisted theme/language selectors and retry URL.
- [x] Redirect backend sign-in failures to the public frontend error view without emitting HTML from the backend.
- [x] Preserve APP_BASE_PATH behavior and verify redirect, frontend entry handling, backend tests, and production build.
- [x] Update the as-built specification and plan for the error route.

## Ctrl+C shutdown and terminal recovery

- [x] Forward one terminal SIGINT through the launcher, allow the backend to finish shutdown once, and return a conventional interrupt exit status.
- [x] Bound Oracle bridge cleanup with graceful exit and SIGTERM/SIGKILL escalation; remove temporary compiler output.
- [x] Verify terminal process-group Ctrl+C, one shutdown delivery, helper cleanup, Up Arrow shell-history recovery in a pseudo-terminal, and the complete `npm test` suite.
- [x] Update the as-built specification and plan for process shutdown behavior.
