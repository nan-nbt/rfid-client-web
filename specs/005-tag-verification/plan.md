# Tag Verification: As-Built Plan

Historical feature identifier: `005-tag-verification`.

## Architecture

- `frontend/js/components/VerificationTagPage.vue` is a focused Vue page component using the shared app connection ID, barcode lookup API client, and `ActivityLog.vue` layout.
- `frontend/js/App.vue` registers the page, provides a dedicated API client/log, disables conflicting reader operations during verification, and drains the in-flight transaction before shared disconnect.
- `frontend/js/features/verification-tag-state.js` independently handles exact barcode lookup results and a single inventory request so a failed Oracle lookup does not prevent inventory reading; it validates the single-tag response, selects a unique exact barcode row separately from EPC field validation for table highlighting, composes Stored EPC from valid fields, and compares it to Tag EPC.
- `backend/services/oracle-barcode-lookup.mjs` validates the same-origin request and provides separate exact-barcode and RFID-Code lookup paths over the same authenticated Oracle bridge.
- `backend/services/oracle-jdbc-bridge/OracleBarcodeBridge.java` binds the selected lookup value, brand, and factory with prepared statements in the existing read-only database connection.
- Oracle credentials and RFID service tokens remain server-side.
- `frontend/js/composables/use-language.js` supplies English, Indonesian and Simplified Chinese labels.
- `frontend/styles.css` styles the single-card barcode entry, EPC comparison, result status and barcode information table using existing design tokens and Tag Authorization table conventions, including the shared row-count label and outlined tag icon.

## Verification rule

- Inventory response must contain exactly one tag with a 24-character hexadecimal EPC; its EPC is displayed unchanged (normalized to uppercase/compact hex by the existing parser) as Tag EPC under a READER eyebrow.
- The exact barcode entered by the user retrieves the barcode rows before the single inventory request, even when the Oracle query fails. The table displays only those returned rows whose barcode exactly matches the user's query. The UI labels barcode entry as Query, uses Tag EPC under a READER eyebrow, and presents concise single-line barcode details and one-tag inventory guidance.
- The entered barcode must match exactly one queried row to verify. A unique exact row is highlighted independently of EPC composition; Stored EPC is that row's `rfidCode + dem`, normalized to uppercase and validated as 24 hexadecimal characters.
- Verified requires exact equality between Tag EPC and Stored EPC; every other result is Unverified.

## Reader behavior

- Each explicit form submission queries the exact entered barcode, then issues exactly one `GET inventory` request even after an Oracle lookup failure; no timer, polling, continuous inventory, RFID write, or automatic inventory retry is used.
- No tags, multiple tags, or invalid EPC produce Unverified; the successful barcode query result remains displayed, and no tag is selected for comparison. Malformed inventory responses and request failures are treated as unknown inventory errors, not zero-tag results; inventory errors and barcode lookup errors have separate Unverified states.
- Disconnect waits for the current verification to finish, consistent with the app's shared reader session behavior.

## Documentation

- `spec.md` records feature behavior and acceptance criteria; `tasks.md` tracks its implementation.
- Project-level as-built specification and plan link this feature.
- `docs/dependency/rfidapi.md` is the vendor Windows UHF DLL manual and remains unchanged because this feature did not change that upstream interface; the application REST allowlist is implemented in `backend/services/rfid-api-client.mjs`.
