# Gate Authorization Tag Tasks

- [x] Add feature specification and confirm switch ordering, bit values, and operating modes.
- [x] Add Gate Authorization Tag to the Main Menu and compose its page component.
- [x] Use the app-wide TCP reader connection and session state.
- [x] Add RF power controls with 0–30 validation and optional reader persistence.
- [x] Share one Reader Session header menu and connection card across pages.
- [x] Move Reader Session configuration to one header menu and share its connection ID across both reader pages.
- [x] Remove page-local Reader Session cards and drain active page operations before shared disconnect.
- [x] Persist the shared connection ID in tab-scoped browser storage and clear it after successful disconnect.
- [x] Keep Disconnect available during scanning and wait for an in-flight scan before disconnecting.
- [x] Add the shared Activity Log card with its clear-log control and the inventory table clear control.
- [x] Give Reader Session, Mass Batch, and Gate Authorization independent activity logs.
- [x] Implement gate authorization switches, suffix mapping, read-only mode, and automatic written mode.
- [x] Select each TID+EPC inventory record with a TID mask and clear the selector after each write so Written mode can process multiple tags.
- [x] Prevent automatic replay after an EPC write error.
- [x] Update responsive styling and project as-built documentation.
- [x] Build the frontend to validate Vue compilation.
- [x] Add the empty Barcode Information table below Scanned tags, with three-language labels and an empty state; update the feature spec and as-built plan.
- [x] Verify the barcode table placement, empty state, and translations with focused tests and a production frontend build.
