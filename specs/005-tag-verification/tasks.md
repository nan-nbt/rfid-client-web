# Tag Verification Tasks

Historical feature identifier: `005-tag-verification`.

- [x] Define the single-tag verification rule, show returned EPCs for diagnosis, and reject zero/multiple/invalid inventory results.
- [x] Add focused state helpers and unit tests for single-tag parsing, exact barcode selection/EPC composition, and EPC equality.
- [x] Add the Tag Verification page with barcode entry, EPC comparison, result status, barcode table, and isolated activity log; keep all verification information in one card.
- [x] Register the page in main navigation and coordinate its single reader request with the shared reader session/disconnect.
- [x] Add responsive, theme-aware styling and translated labels.
- [x] Record physical-reader acceptance: user reported on 2026-12-23 that restarting `npm run start` restored barcode verification. On 2026-12-23, user confirmed one-tag Verified, one-tag differing EPC/Unverified, multiple-tag, and no-tag results all passed and matched requirements. These are user-run results, not agent-run end-to-end tests.
- [x] Build the frontend and run focused unit tests.
- [x] Remove the temporary Tag Verification rule test after initial local verification; retain the focused malformed-inventory regression test added during the no-tag activity update.
- [x] Query barcode information from the exact barcode entered by the user, then compare that barcode-selected database row's `RFID_CODE + DEM_MK` EPC against the single EPC returned by inventory. Keep inventory limited to one request and reject zero, multiple, or invalid tag results.
- [x] Verify barcode query request validation and Oracle SQL selection are exact and parameterized, and that the table is populated only from that entered-barcode query.
- [x] Update the feature and project specs/plans to reflect barcode-first lookup and exact comparison; run focused checks and the application build.
- [x] Keep the inventory read to one request when Oracle lookup fails; preserve exact barcode bytes, distinguish inventory failures, and treat a successful response without an array tag list as unknown rather than zero tags.
- [x] Highlight a unique exact barcode row independently of whether its RFID Code and DEM can compose a Stored EPC; clarify lookup/table text and reader connection guidance.
- [x] Verify focused state rules and compile the frontend bundle without end-to-end testing.
- [x] Keep all computed success/failure log text static so EPC and Oracle data are not copied into the page log.
- [x] Explain that Oracle is looked up by the entered barcode first and the EPC comparison is not an RFID-code lookup.
- [x] Add the Oracle lookup length limit to barcode input and provide a prompt to connect the shared reader.
- [x] Refresh the query label, reader EPC label, and concise single-line barcode details and inventory note.
- [x] Match the Reader Tag EPC outline icon and barcode row-count label to Tag Authorization.

<!-- devai:before-release -->
## Before release

- [x] Before release: physical-reader acceptance is complete per user report on 2026-12-23: one-tag Verified, one-tag differing EPC/Unverified, multiple-tag, and no-tag scenarios all passed and matched requirements. App defaults remain exactly one valid tag per transaction and reject other inventory counts.
