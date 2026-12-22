# Gate Authorization Tag

## Purpose

Provide a separate RFID reader workflow for displaying and writing four gate authorization bits in the final four hexadecimal characters of an EPC.

## User needs

- Open **Gate Authorization Tag** from **Main Menu**, below **Mass Batch Initialize Tag**.
- Use the app-wide reader session configured from the header's Reader Session menu, including its TCP reader IP address and port.
- Set RF power from 0 through 30 and configure enabled reader antennas 1–16 in the separate **READER TUNNING** card below **READER SESSION**; optionally save either setting on the reader.
- Set authorization independently for All Prohibited, Entrance Gate, Development Center, and Sample Room. The displayed EPC suffix is a four-character binary value where `1` means authorized and `0` means unauthorized.
- Read tags without changing them, or automatically write the selected authorization value as tags are scanned.
- Review each scanned tag by its 20-hex RFID Code and the last four EPC characters. Show a separate Barcode Information table beneath Scanned tags, with rows from the server-side Oracle barcode lookup when available.
- Review recent reader/API activity and clear the activity log from its card; keep its activity entries separate from Reader Session and Mass Batch logs. Clear the current inventory table independently.

## Behavior

- Switches appear bottom-to-top in the reference order: All Prohibited, Entrance Gate, Development Center, Sample Room. Their values form the EPC suffix in that order. Therefore, activating only Development Center yields `0010`.
- EPCs must contain 24 hexadecimal characters. The first 20 characters are displayed as RFID Code; the last four are the authorization value.
- A single application-wide connection ID and reader address are kept in browser `sessionStorage` for the current tab so they survive reloads and can be used to disconnect; successful disconnect clears the stored session. Both pages call existing server-proxied RFID operations with this shared connection ID; credentials remain server-side.
- Reader connection, RF power, and antenna controls are shared by both reader workflows. The header panel separates them into a **READER SESSION** card and a **READER TUNNING** card below it; current RF power and antenna selections load on connect; both settings can be applied and optionally persisted.
- **Read Only** continuously inventories tags while scanning is active and never writes EPC data. Each inventory update looks up its distinct valid 20-character RFID codes through the authenticated app backend. The server queries Oracle `DEV_BARNO` using a read-only JDBC connection, with `IDX_BRAND_NO` and `IDX_FACT_NO` scope, then returns the 14 barcode columns shown in the Barcode Information table. Barcode lookup loading, error, no-result, and pre-scan states are shown separately. Stale lookup responses are discarded when a newer inventory result arrives.
- **Written** continuously inventories tags while scanning is active. It processes each inventory record by its TID and EPC, skips a tag whose EPC suffix already equals the selected value, and selects each remaining tag with a full TID-bank mask before writing. It preserves the first 20 EPC characters and writes the current switch value into the final four characters. It clears the TID selection after each write so inventory can find the next records.
- A successful write is remembered for the TID, RFID Code, source EPC snapshot, and selected value during the page session to avoid repeating a write against stale inventory results. Confirmed EPC writes from Mass Batch invalidate this cache, so Gate Authorization reevaluates tags after initialization. Records without a usable TID are skipped and logged because the API cannot target them individually.
- If an EPC write returns an error, scanning stops. Since a lost response can follow a successful physical write, the page does not automatically replay that write.
- The page keeps a local scan count and current scan results. Scanning continues while the user switches to another page, and the Stop control remains available when the user returns. Closing the page or disconnecting stops its browser polling timer; page navigation does not issue an implicit disconnect.
- The header's shared Disconnect control stops both pages' active loops, waits for in-flight operations to finish, then calls the API with the shared connection ID.
- An Activity Log card appears below the reader and inventory panels, using the shared layout and clear-log control. Clear Table removes current inventory rows without stopping active scanning; a later inventory response can populate new rows.
- Gate Authorization, Mass Batch Initialize Tag, and the header Reader Session menu have separate activity data stores; clearing one does not clear another.

## Acceptance criteria

1. The Main Menu contains Gate Authorization Tag after Mass Batch Initialize Tag.
2. Both reader pages use the same app-wide reader session and connection ID; connecting or disconnecting from the header updates both pages.
3. Switches are shown in the confirmed bottom-to-top order and produce `0010` when only Development Center is enabled.
4. Read Only can scan and list valid EPCs as 20-hex RFID Code plus four-character suffix, without making write calls.
5. Written mode processes inventory records by TID+EPC, skips tags already carrying the selected suffix, selects each other tag by TID, and writes the selected suffix while retaining the 20-character RFID Code. It clears the TID selection after each write and avoids a second successful write for the same TID/RFID Code/suffix during the page session.
6. An EPC write error stops written scanning and is not retried automatically.
7. Invalid or non-24-character EPC values are omitted from the table and are not written.
8. The connected session ID is shown, survives a page reload in the same tab, and is sent on disconnect; Disconnect remains enabled while inventory polling runs.
9. The page includes the shared Activity Log card with a working Clear log control.
10. Clear table removes the current inventory rows without disconnecting or stopping active scanning.
11. RF power can be set from 0 through 30 in the separate **READER TUNNING** card below **READER SESSION**, with optional persistence and status feedback.
12. The tuning card loads the current enabled antenna selection on connection, permits choosing antennas 1–16, and applies the selection with optional persistence.
13. Antenna controls are unavailable without an active reader connection and display status or API errors.
14. The shared session ID is shown in the Reader Session menu.
15. Clearing the Gate Activity Log does not clear Reader Session or Mass Batch activity entries.
16. The RFID INVENTORY card shows Barcode Information immediately below Scanned tags, with all 14 Oracle columns and translated heading/loading/error/empty states. Valid distinct scanned RFID codes are looked up through the authenticated, same-origin server endpoint using read-only Oracle access scoped to configured brand and factory. No Oracle credentials enter browser code.

## Boundaries and limitations

- Authorization state is held in the four browser switches and is not loaded from or saved to an external authorization database.
- The server-side barcode query reads `DEV_BARNO` with a read-only Oracle account, parameterizes RFID-code values, scopes every lookup by `IDX_BRAND_NO` and `IDX_FACT_NO`, and caps its result set at 2,000 rows. The Oracle credentials and JDBC driver path remain server-side.
- Barcode information comes from the Oracle service configured for the deployment; unavailable connections show an error state without logging scanned RFID codes or database credentials.
- The app holds one shared reader connection for both reader workflows. The backend RFID service and upstream session remain process-local.
