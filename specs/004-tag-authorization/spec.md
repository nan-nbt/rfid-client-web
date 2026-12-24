# Tag Authorization

This feature remains under the historical `004-tag-authorization` directory; **Tag Authorization** is the visible app name.

## Purpose

Provide a separate RFID reader workflow for displaying and writing four gate authorization bits in the final four hexadecimal characters of an EPC.

## User needs

- Open **Tag Authorization** from **Main Menus**, below **Tag Initialization**.
- Use the app-wide reader session configured from the bottom-right **Configurations** control beside the global connection status; its drawer contains shared reader connection, RF power/antenna controls, and reader activity.
- Set RF power from 0 through 30 and configure enabled reader antennas 1–16 in the separate **READER TUNNING** card below **READER SESSION**; optionally save either setting on the reader.
- Set authorization independently for All Prohibited, Entrance Gate, Development Center, and Sample Room. The displayed EPC suffix is a four-character binary value where `1` means authorized and `0` means unauthorized.
- Read tags without changing them, or automatically write the selected authorization value as tags are scanned.
- Review each scanned tag by its 20-hex RFID Code and the last four EPC characters. Read Only and Written have separate Scanned tags and Barcode information data. Read Only shows the latest inventory scan temporarily. Written lists only tags whose EPC write succeeded and keeps those records across later scans and mode switches until the user clears the Written table. The Written barcode table follows those confirmed-write records. Export the current mode's scanned tags and barcode information together in one workbook, on separate worksheets.
- Review recent reader/API activity and clear the activity log from its card; keep its activity entries separate from Reader Session and Tag Initialization logs. Clear Table affects only the currently selected mode's Scanned tags and Barcode information data.

## Behavior

- Switches appear bottom-to-top in the reference order: All Prohibited, Entrance Gate, Development Center, Sample Room. Their values form the EPC suffix in that order. Therefore, activating only Development Center yields `0010`.
- EPCs must contain 24 hexadecimal characters. The first 20 characters are displayed as RFID Code; the last four are the authorization value.
- A single application-wide connection ID and reader address are kept in browser `sessionStorage` for the current tab so they survive reloads and can be used to disconnect; successful disconnect clears the stored session. All three reader workflows use existing server-proxied RFID operations with this shared connection ID; credentials remain server-side.
- Reader connection, RF power, and antenna controls are shared by all three reader workflows. The bottom-right **Configurations** drawer separates them into a **READER SESSION** card and a **READER TUNNING** card below it; current RF power and antenna selections load on connect; both settings can be applied and optionally persisted.
- **Read Only** continuously inventories tags while scanning is active and never writes EPC data. When an inventory response contains zero tags, the Activity Log records a no-tags-returned entry for every successful poll that returns an empty result; this reports the inventory result and does not imply no physical tags are in range when a mask is active. A later non-empty result followed by an empty result logs a new entry. Starting a new scan also allows an empty result to be logged again. Each inventory update replaces the temporary Read Only tag list and looks up its distinct valid 20-character RFID codes through the authenticated app backend when the set of codes changes; repeated scans with the same codes keep their barcode rows. The server queries Oracle `DEV_BARNO` using a read-only JDBC connection, with `IDX_BRAND_NO` and `IDX_FACT_NO` scope, then returns the 14 barcode columns shown in the Barcode information table. Barcode lookup loading, error, no-result, and pre-scan states are shown separately. Stale lookup responses are discarded when a newer inventory result arrives.
- **Export data** exports the current Read Only or Written table contents into one `.xlsx` workbook with separate **Scanned tags** and **Barcode information** worksheets. The Scanned tags worksheet contains the displayed TID, RFID Code, and authorization columns; the barcode worksheet contains the displayed 14 Oracle columns. Export data is unavailable when both tables are empty and remains independent of scanning, writes, and clearing.
- **Written** continuously inventories tags while scanning is active. When an inventory response contains zero tags, the Activity Log records a no-tags-returned entry for every successful poll that returns an empty result; this reports the inventory result and does not imply no physical tags are in range when a mask is active. A later non-empty result followed by an empty result logs a new entry. Starting a new scan also allows an empty result to be logged again. It processes each inventory record by its TID and EPC, logs an activity entry on every poll for each scanned tag whose EPC suffix already equals the selected value, then skips writing that tag. It selects each remaining tag with a full TID-bank mask before writing, preserves the first 20 EPC characters, and writes the current switch value into the final four characters. It clears the TID selection after each write so inventory can find the next records. Only confirmed successful EPC writes are added to the Written Scanned tags list; later inventory updates and switching modes do not clear these records. Successful writes are updated by TID/RFID Code if written again. Written barcode information is queried for those retained records.
- Clear table clears only the currently selected mode's Scanned tags and Barcode information data. Read Only data is rebuilt by the next inventory response; Written data accumulates again only after another successful write.
- A successful write is remembered for the TID, RFID Code, source EPC snapshot, and selected value during the page session to avoid repeating a write against stale inventory results. Confirmed EPC writes from Tag Initialization invalidate this cache, so Tag Authorization reevaluates tags after initialization. Records without a usable TID are skipped and logged because the API cannot target them individually. A successful EPC write response adds or updates the tag in the Written list, even if clearing the TID selection subsequently fails.
- When an EPC write returns a definitive client-error response (HTTP 4xx other than authentication/origin failures 401/403 or timeout 408) with `success: false`, Written mode logs the rejection, clears the TID selection, and continues scanning so a later inventory poll can retry the unchanged tag. For transport errors, timeout/408, server errors, malformed responses, or any other result that cannot confirm rejection, scanning stops to avoid replaying a write that may already have succeeded. Failure to clear the TID selection also stops scanning.
- The page keeps a local scan count and current scan results. Scanning continues while the user switches to another page or closes the page tab; the Stop control remains available when the page is reopened. The scan stops only when the user selects Stop, disconnects the reader, or closes the application. Page navigation or closing its tab does not issue an implicit disconnect.
- The shared Disconnect control stops all active workflow loops, waits for in-flight reader operations to finish, then calls the API with the shared connection ID.
- An Activity Log card appears below the reader and inventory panels, using the shared layout and clear-log control. Clear Table removes tags and barcode rows for the selected mode without stopping active scanning. A later Read Only inventory response can repopulate its table; Written rows are added only after successful writes.
- Tag Authorization, Tag Initialization, and Tag Verification have separate activity data stores; clearing one does not clear another. Reader connection activity is shared in the **Configurations** drawer.

## Acceptance criteria

1. The Main Menu contains Tag Authorization after Tag Initialization.
2. All three reader workflows use the same app-wide reader session and connection ID; connecting or disconnecting from the Configurations drawer updates all of them.
3. Switches are shown in the confirmed bottom-to-top order and produce `0010` when only Development Center is enabled.
4. Read Only can scan and list valid EPCs as 20-hex RFID Code plus four-character suffix, without making write calls.
5. Written mode processes inventory records by TID+EPC, logs each scanned tag already carrying the selected suffix on every poll before skipping it, selects each other tag by TID, and writes the selected suffix while retaining the 20-character RFID Code. It clears the TID selection after each write and avoids a second successful write for the same TID/RFID Code/suffix during the page session.
6. A definitive HTTP 4xx EPC-write rejection (excluding 401, 403, and 408) with `success: false` allows written scanning to continue and retry on a later inventory poll; transport errors, authentication/origin failures, timeout/408, server errors, malformed responses, and any uncertain outcome stop scanning and are not replayed automatically.
7. Invalid or non-24-character EPC values are omitted from the table and are not written.
8. The connected session ID is shown, survives a page reload in the same tab, and is sent on disconnect; Disconnect remains enabled while inventory polling runs.
9. The page includes the shared Activity Log card with a working Clear log control.
10. Clear table removes the current inventory rows without disconnecting or stopping active scanning.
11. RF power can be set from 0 through 30 in the separate **READER TUNNING** card below **READER SESSION**, with optional persistence and status feedback.
12. The tuning card loads the current enabled antenna selection on connection, permits choosing antennas 1–16, and applies the selection with optional persistence.
13. Antenna controls are unavailable without an active reader connection and display status or API errors.
14. The active shared session ID is shown in the **Configurations** drawer.
15. Clearing the Tag Authorization Activity Log does not clear Reader Session or Tag Initialization activity entries.
16. The RFID INVENTORY card provides separate Scanned tags and Barcode information data for Read Only and Written modes. Read Only shows only the latest scan; Written accumulates only successful EPC writes and retains them across scans and mode switches until that mode's table is cleared. Clearing one mode leaves the other unchanged. Each mode's barcode table has all 14 Oracle columns and translated heading/loading/error/empty states, querying distinct valid RFID codes through the authenticated, same-origin server endpoint with read-only Oracle access scoped to configured brand and factory. No Oracle credentials enter browser code.
17. Failed or skipped writes never appear in the Written table; a confirmed successful EPC write adds or updates its corresponding row.
18. Export data exports the current mode's displayed scanned tags and barcode information as separate worksheets in a single `.xlsx` workbook; it is disabled only when both datasets are empty and does not alter inventory state.

## Boundaries and limitations

- Authorization state is held in the four browser switches and is not loaded from or saved to an external authorization database.
- The server-side barcode query reads `DEV_BARNO` with a read-only Oracle account, parameterizes RFID-code values, scopes every lookup by `IDX_BRAND_NO` and `IDX_FACT_NO`, and caps its result set at 2,000 rows. The Oracle credentials and JDBC driver path remain server-side.
- Barcode information comes from the Oracle service configured for the deployment; unavailable connections show an error state without logging scanned RFID codes or database credentials.
- The app holds one shared reader connection for Tag Initialization, Tag Authorization, and Tag Verification. The backend RFID service and upstream session remain process-local.
