# Tag Authorization Tasks

Historical feature identifier: `004-tag-authorization`.

- [x] Add feature specification and confirm switch ordering, bit values, and operating modes.
- [x] Add Tag Authorization to the Main Menu and compose its page component.
- [x] Use the app-wide TCP reader connection and session state.
- [x] Add RF power controls with 0–30 validation and optional reader persistence.
- [x] Share one Reader Session header menu and connection card across pages.
- [x] Move reader connection settings into the bottom-right Configurations drawer and share its connection ID across all reader workflows.
- [x] Remove page-local Reader Session cards and drain active page operations before shared disconnect.
- [x] Persist the shared connection ID in tab-scoped browser storage and clear it after successful disconnect.
- [x] Keep Disconnect available during scanning and wait for an in-flight scan before disconnecting.
- [x] Add the shared Activity Log card with its clear-log control and the inventory table clear control.
- [x] Give Reader Session, Tag Initialization, and Tag Authorization independent activity logs.
- [x] Implement gate authorization switches, suffix mapping, read-only mode, and automatic written mode.
- [x] Select each TID+EPC inventory record with a TID mask and clear the selector after each write so Written mode can process multiple tags.
- [x] Continue after confirmed EPC-write rejections and prevent replay when the write outcome is ambiguous.
- [x] Log each scanned Written-mode tag that already has the selected authorization value on every poll.
- [x] Before release: app operator verifies per-tag activity messages in Written mode on DEV/test.
- [x] Update responsive styling and project as-built documentation.
- [x] Build the frontend to validate Vue compilation.
- [x] Add the Barcode Information table below Scanned tags with all 14 columns, three-language labels, and loading/error/empty states; connect scanned RFID codes to the authenticated, scoped, read-only Oracle barcode endpoint.
- [x] Update the feature spec, as-built plan, application spec, `.env.example`, and Docker deployment instructions for server-side Oracle barcode lookup.
- [x] Verify the browser-to-Oracle path against the configured DEV system, confirm authentication/input/origin rejection, and complete the security review.
- [x] Keep Read Only and Written inventory/barcode data separate; Written mode retains confirmed successful EPC writes until its table is cleared, verified by nine inventory-state tests and a frontend build.
- [x] Add an **Export data** action to RFID INVENTORY that exports the active mode's scanned tags and barcode information as separate worksheets in one Excel workbook; validate the workbook ZIP structure and button placement locally.
- [x] Verify the **Export data** action and workbook contents in the authenticated app UI against a reachable DEV/test RFID reader; the user confirmed this verification on 2026-12-22.
- [x] Verify the authenticated Read Only/Written inventory and successful-write retention flow in the actual app UI against a reachable DEV/test RFID reader; the user confirmed this verification on 2026-12-22.
- [x] Log no-tag results in Tag Initialization automatic polling, each manual inventory read, Tag Authorization polling (separate Read Only/Written trackers), and Tag Verification; log every empty continuous-scan poll and each manual/verification empty result. Verify per-poll behavior, malformed inventory rejection, and verification unknown-response handling with focused unit tests; compile the frontend.
