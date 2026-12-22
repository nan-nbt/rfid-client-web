# Gate Authorization Tag: As-Built Plan

## Architecture

- `frontend/js/components/ReaderSession.vue` renders separate READER SESSION and READER TUNNING cards in the application header panel, with the tuning card below the connection card. Tuning loads current RF power and enabled antennas on connect and exposes GET/POST operations for both settings on the active connection. It persists the shared session ID, address, and port for the current tab; its pre-disconnect callback stops and drains page operations first.
- `frontend/js/components/GateAuthorizationPage.vue` uses the app-wide connection ID for authorization switches, read/write mode, inventory polling, table controls, and the activity log. It has no page-local reader configuration.
- `frontend/js/App.vue` registers the page beneath the Main Menu and composes the feature with the shared API request and activity log functions.
- The page uses existing same-origin RFID API proxy operations. No backend endpoint or upstream RFID API contract change is required.
- The page composes the shared `ActivityLog.vue` card and clear-log action; the inventory card has a separate control for clearing its current table rows.
- The RFID INVENTORY card displays the barcode records returned for the distinct valid RFID codes in the latest scan. Its 14 Oracle columns are horizontally scrollable, with loading, error, empty-result, and pre-scan messages.
- `frontend/js/components/GateAuthorizationPage.vue` ties each lookup to a sorted RFID-code signature and discards superseded responses so prior scans cannot overwrite current results.
- `frontend/js/composables/use-api-client.js` directs barcode-information requests to the authenticated app route while preserving the existing RFID API request path.
- `backend/http/app-server.mjs` protects `/api/barcode-information` with the existing app session and dispatches it to the barcode controller. The controller requires a same-origin GET and validates 20-hex codes.
- `backend/services/oracle-barcode-lookup.mjs` compiles and manages the server-side Java JDBC process, limiting each bridge request to 500 codes and never logging SQL parameters or stderr details.
- `backend/services/OracleBarcodeBridge.java` uses prepared-statement parameters, read-only JDBC access, configured brand/factory filters, and a 2,000-row response cap. Oracle values never enter browser configuration.
- Docker installs the Java toolchain at image build time and mounts `DB_JDBC_DRIVER_JAR` read-only from the deployment host; neither `.env` nor the JAR is copied into the image.
- App supplies a separate `useApiClient()` instance to Gate Authorization, Reader Session, and Mass Batch so their activity entries and clear actions remain isolated.
- `frontend/styles.css` supplies responsive layout and switch styling consistent with the existing application.

## EPC mapping

- Inventory EPCs are accepted when they contain exactly 24 hexadecimal characters.
- The first 20 hexadecimal characters are displayed as RFID Code and preserved by writes.
- The four gate switch values are concatenated bottom-to-top in reference order: All Prohibited, Entrance Gate, Development Center, Sample Room.
- Each bit is `1` for authorized and `0` for unauthorized. Development Center alone therefore yields `0010`.

## Write behavior

- Read Only scans without writes.
- Written mode processes each TID+EPC inventory record, skips records already carrying the selected suffix, and applies a full TID-bank mask before writing so each physical tag is selected independently. It clears the TID selector after each write so subsequent inventory can find other tags. Successful writes are remembered by TID, RFID Code, and suffix for this page session. Records without a usable TID are skipped and logged because the API cannot target them individually.
- A write error ends polling because the upstream operation may have succeeded despite a lost response. The page does not replay that write automatically.
- Leaving the page cancels its browser polling timer. Disconnect remains an explicit operator action.
- Disconnect is enabled during polling, stops new scans, waits for the in-flight request to finish, and then uses the stored connection ID. A failed disconnect retains the ID so the operator can retry.

## Documentation

- `spec.md` records user requirements and acceptance criteria.
- `tasks.md` tracks the feature implementation and documentation work.
- The project-level as-built spec is updated with the feature and source map entry.
- `docs/rfidapi.md` is unchanged because the upstream contract did not change.
