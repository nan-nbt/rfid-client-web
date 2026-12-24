# Tag Verification

This feature remains under the historical `005-tag-verification` directory; **Tag Verification** is the visible app name.

## Purpose

Provide a single-tag verification workflow that compares an RFID tag's EPC with the EPC composed from the barcode-selected Oracle record.

## User needs

- Open **Tag Verification** from **Main Menus**.
- Use the shared reader connection and its bottom-right **Configurations** control; connect one reader before starting verification.
- Verify exactly one tag with a single inventory request per transaction; do not continuously inventory or accept multiple scanned tags.
- Compare and display the reader **Tag EPC** and database **Stored EPC** between the reader and database sections.
- Show the barcode input/query, Tag and Stored EPC comparison, Verified/Unverified result, and barcode information table together inside one card; keep the Activity Log separate.
- Show a clear **Verified** or **Unverified** result with an icon.

## Behavior

- A transaction requires a non-whitespace barcode of at most 256 characters and an active shared reader connection. The exact entered string (including surrounding whitespace, if present) is sent unchanged to Oracle. The Verify tag button is disabled while a reader operation is busy.
- On submission the page queries Oracle with the exact barcode string entered by the user, displays only rows whose barcode exactly matches that string, then sends one `GET inventory` request even if the barcode lookup fails. The page's concise, single-line barcode information description explains that Oracle barcode details are shown and Tag EPC is compared with RFID Code + DEM; its note says each check makes one inventory read and requires one tag.
- Verification accepts an inventory response only when its data is an array containing exactly one tag with a valid 24-hex EPC. A malformed/missing inventory tag list or a failed inventory request is treated as an unknown inventory error, not as zero tags; genuine zero tags, multiple tags, and invalid EPCs produce an Unverified result, but successful barcode-query results remain displayed. Returned EPCs are shown for diagnosis; none of multiple tags is selected or verified.
- For exactly one valid tag, the displayed Tag EPC is the reader's inventory EPC. The exact submitted barcode must match one row returned by the barcode query; ambiguous duplicate barcode rows do not verify. A uniquely selected row is highlighted even when its RFID Code or DEM is invalid; it is not composed into a Stored EPC in that case.
- The database EPC is `RFID_CODE + DEM_MK`, represented in the Oracle row as `rfidCode + dem`. Both parts must be valid hexadecimal values of 20 and 4 characters respectively. **Verified** is shown only when this composed 24-character value exactly equals the scanned Tag EPC. All missing, invalid, ambiguous, failed, or mismatching cases are **Unverified**. The selected database row is highlighted even if its EPC fields cannot be composed.
- The barcode table presents the existing 14 Oracle columns with the matching barcode record highlighted. Its loading/error/empty states reuse Tag Authorization styling, including the `Record: {count}` row-count label and matching outlined tag icon.
- Each result is logged in this page's separate Activity Log. The log does not contain the RFID EPC or Oracle result values. Zero-tag results log no-tag guidance, malformed inventory responses and failed inventory lookups are treated as unknown inventory errors rather than zero tags, and all result log descriptions use fixed text rather than API/database values.
- The app waits for an in-flight verification transaction before shared reader disconnect. No operation is started automatically on page navigation. There is no timer, continuous inventory, tag write, or automatic retry of an inventory request.

## Acceptance criteria

1. Tag Verification is available in main navigation, has its own API activity log and clear control, and uses the shared reader session.
2. Barcode entry, Tag/Stored EPC comparison, verification result/status, and the 14-column barcode information table appear within one shared card; the Activity Log stays separate.
3. The page submits the user-entered barcode as the barcode-information query, shows only matching rows in the table, and submits exactly one inventory request per verification transaction.
4. Inventory results with zero tags, more than one tag, or an invalid EPC are rejected as Unverified without selecting a tag.
5. The reader's single valid 24-hex EPC is displayed as Tag EPC; the exact submitted barcode selects the database record and its RFID Code + DEM value composes Stored EPC.
6. The barcode table follows Tag Authorization's 14-column layout and contains only data returned for the user's barcode query.
7. Stored EPC is composed from the selected database row's 20-hex RFID Code plus four-hex DEM value; Verified is shown only for exact equality with Tag EPC.
8. Success and failure results display text and an accessible status icon; logs are isolated from other page logs and contain no EPC/database data.
9. The retained verification state test confirms that malformed successful inventory responses are treated as unknown errors rather than zero tags; dedicated workflow/integration tests are not maintained.

## Boundaries and limitations

- The authenticated, read-only Oracle endpoint supports exact user-barcode queries for Tag Verification and RFID Code queries for Tag Authorization; RFID API contracts are unchanged.
- A reader inventory request may physically report multiple tags. The client rejects the response rather than attempting continuous reads or silently picking one.
