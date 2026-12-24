# Tag Authorization: As-Built Plan

Historical feature identifier: `004-tag-authorization`.

## Architecture

- `frontend/js/components/ReaderSession.vue` renders separate READER SESSION and READER TUNNING cards in the drawer opened by the bottom-right **Configurations** control; the tuning card is below the connection card. Tuning loads current RF power and enabled antennas on connect and exposes GET/POST operations for both settings on the active connection. It persists the shared session ID, address, and port for the current tab; its pre-disconnect callback stops and drains page operations first.
- The three implemented workflows—Tag Initialization, Tag Authorization, and Tag Verification—share the same reader session and connection ID.
- `frontend/js/App.vue` composes the page with shared reader configuration, API request wiring, and activity log functions.
- The page uses existing same-origin RFID API proxy operations. No backend endpoint or upstream RFID API contract change is required.
- The page composes the shared `ActivityLog.vue` card and clear-log action; the inventory card has separate **Export data** and Clear table controls. Export data creates a dependency-free `.xlsx` workbook with Scanned tags and Barcode information sheets from the currently selected mode's displayed rows.
- The RFID INVENTORY card keeps independent inventory state for Read Only and Written. Read Only displays the latest scan's tags and barcode rows; repeated scans with unchanged RFID-code sets preserve loaded barcode data. Each mode logs a no-tag activity entry for every successful inventory poll that returns an empty result; the modes keep independent inventory state. Malformed inventory responses are rejected and logged without replacing the displayed mode inventory. Clearing a mode resets its lookup signature so rescanning the same code triggers a fresh lookup. Written accumulates only confirmed successful EPC writes, preserves them across subsequent scans and mode switches, and clears them only when the user clears that mode's table. Barcode lookups are independently revision-checked and retried per mode.
- `frontend/js/components/GateAuthorizationPage.vue` ties each lookup to a sorted RFID-code signature and discards superseded responses so prior scans cannot overwrite current results.
- `frontend/js/composables/use-api-client.js` directs barcode-information requests to the authenticated app route while preserving the existing RFID API request path.
- `backend/http/app-server.mjs` protects `/api/barcode-information` with the existing app session and dispatches it to the barcode controller. The controller requires a same-origin GET and validates 20-hex codes.
- `backend/services/oracle-barcode-lookup.mjs` compiles and manages the server-side Java JDBC process, limiting each bridge request to 500 codes and never logging SQL parameters or stderr details.
- `backend/services/oracle-jdbc-bridge/OracleBarcodeBridge.java` uses prepared-statement parameters, read-only JDBC access, configured brand/factory filters, and a 2,000-row response cap. Oracle values never enter browser configuration.
- Docker installs the Java toolchain at image build time and mounts `DB_JDBC_DRIVER_JAR` read-only from the deployment host; neither `.env` nor the JAR is copied into the image.
- App supplies a separate `useApiClient()` instance to Tag Authorization, Reader Session, Tag Initialization, and Tag Verification so their activity entries and clear actions remain isolated.
- `frontend/styles.css` supplies responsive layout and switch styling consistent with the existing application.

- Reader connection, RF power, and antenna controls are shared across Tag Initialization, Tag Authorization, and Tag Verification.

- Inventory EPCs are accepted when they contain exactly 24 hexadecimal characters.
- The first 20 hexadecimal characters are displayed as RFID Code and preserved by writes.
- The four gate switch values are concatenated bottom-to-top in reference order: All Prohibited, Entrance Gate, Development Center, Sample Room.
- Each bit is `1` for authorized and `0` for unauthorized. Development Center alone therefore yields `0010`.

## Write behavior

- Read Only scans without writes and replaces its temporary displayed tags on each inventory response. Read Only and Written keep separate no-tag trackers and log a no-tags-returned activity entry for every successful poll that returns an empty inventory. This describes the filtered inventory result and does not imply no physical tags are in range when a mask is active.
- Written mode processes each TID+EPC inventory record, logs an activity entry for each scanned tag that already carries the selected suffix on every poll before skipping its write, and applies a full TID-bank mask before writing so each physical tag is selected independently. It clears the TID selector after each write so subsequent inventory can find other tags. Only successful EPC writes are added to the retained Written table; a later successful write for the same TID/RFID Code updates its row. Successful writes are also remembered by TID, RFID Code, and suffix for this page session. Records without a usable TID are skipped and logged because the API cannot target them individually.
- Clear table clears only the active mode's tags and barcode rows; switching modes does not discard either mode's state.
- A definitive HTTP 4xx write rejection with `success: false` (except authentication/origin failures 401/403 and timeout status 408) is considered confirmed: Written mode clears the TID selection and keeps polling so a later inventory poll can retry. Transport errors, HTTP 401/403/408, server errors, malformed responses, and any other uncertain write outcome stop polling to prevent replaying a write that may have reached the tag. Failure to clear the TID selection also stops polling.
- Leaving the page visible area or closing its tab does not unmount its retained component, so active scanning continues in the background. Stop, shared reader disconnect, or application close ends polling.
- Disconnect is enabled during polling, stops new scans, waits for the in-flight request to finish, and then uses the stored connection ID. A failed disconnect retains the ID so the operator can retry.

## Documentation

- `spec.md` records user requirements and acceptance criteria.
- `tasks.md` tracks the feature implementation and documentation work.
- The project-level as-built spec is updated with the feature and source map entry.
- `docs/dependency/rfidapi.md` is the vendor Windows UHF DLL manual and remains unchanged because this feature did not change that upstream interface; the application REST allowlist is implemented in `backend/services/rfid-api-client.mjs`.
