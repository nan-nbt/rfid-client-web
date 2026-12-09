# Gate Authorization Tag

## Purpose

Provide a separate RFID reader workflow for displaying and writing four gate authorization bits in the final four hexadecimal characters of an EPC.

## User needs

- Open **Gate Authorization Tag** from **Main Menu**, below **Mass Batch Initialize Tag**.
- Configure and connect its reader independently with a TCP reader IP address and port.
- Set RF power from 0 through 30 and optionally save the setting on the reader.
- Set authorization independently for All Prohibited, Entrance Gate, Development Center, and Sample Room. The displayed EPC suffix is a four-character binary value where `1` means authorized and `0` means unauthorized.
- Read tags without changing them, or automatically write the selected authorization value as tags are scanned.
- Review each scanned tag by its 20-hex RFID Code and the last four EPC characters. Do not show a barcode column.
- Review recent reader/API activity and clear the activity log from its card; clear the current inventory table independently.

## Behavior

- Switches appear bottom-to-top in the reference order: All Prohibited, Entrance Gate, Development Center, Sample Room. Their values form the EPC suffix in that order. Therefore, activating only Development Center yields `0010`.
- EPCs must contain 24 hexadecimal characters. The first 20 characters are displayed as RFID Code; the last four are the authorization value.
- The page has its own IP, port, and connection ID state. The connection ID and reader address are kept in browser `sessionStorage` for the current tab so they survive reloads and can be used to disconnect; successful disconnect clears the stored session. It calls the existing server-proxied RFID `connect`, `inventory`, `write`, and `disconnect` operations and does not expose credentials to the browser.
- RF power controls use the independent reader connection and match the range, persistence option, validation, and status feedback of the Reader Session card on Mass Batch Initialize Tag.
- **Read Only** continuously inventories tags while scanning is active and never writes EPC data.
- **Written** continuously inventories tags while scanning is active. For each valid EPC, it preserves the first 20 hexadecimal characters and writes the current switch value into the final four characters when that value differs from the current EPC.
- A successful write is remembered for the RFID Code and selected value during the page session to avoid repeated writes while the tag remains in inventory. Selecting a different value permits an update on a later scan.
- If an EPC write returns an error, scanning stops. Since a lost response can follow a successful physical write, the page does not automatically replay that write.
- The page keeps a local scan count, current scan results, and connection status. Leaving the page stops its browser polling timer; it does not issue an implicit disconnect.
- Disconnect remains available while scanning. It stops future polls, waits for any in-flight scan/write request to finish, then calls the API with the saved connection ID.
- An Activity Log card appears below the reader and inventory panels, using the shared layout and clear-log control. Clear Table removes current inventory rows without stopping active scanning; a later inventory response can populate new rows.

## Acceptance criteria

1. The Main Menu contains Gate Authorization Tag after Mass Batch Initialize Tag.
2. The new page connects using its own IP and port, without changing the connection state shown on Mass Batch Initialize Tag.
3. Switches are shown in the confirmed bottom-to-top order and produce `0010` when only Development Center is enabled.
4. Read Only can scan and list valid EPCs as 20-hex RFID Code plus four-character suffix, without making write calls.
5. Written mode writes the selected suffix while retaining the 20-character RFID Code, and avoids a second successful write for the same code and suffix during the page session.
6. An EPC write error stops written scanning and is not retried automatically.
7. Invalid or non-24-character EPC values are omitted from the table and are not written.
8. The connected session ID is shown, survives a page reload in the same tab, and is sent on disconnect; Disconnect remains enabled while inventory polling runs.
9. The page includes the shared Activity Log card with a working Clear log control.
10. Clear table removes the current inventory rows without disconnecting or stopping active scanning.
11. RF power can be set from 0 through 30 on the Gate Authorization reader session, with optional persistence and status feedback.
12. The global reader indicator remains Connected while either reader workflow has an active session, including when a connection attempt from the other page fails.

## Boundaries and limitations

- Authorization state is held in the four browser switches and is not loaded from or saved to an external authorization database.
- The upstream contract supplies inventory EPC values and EPC writes; no barcode source is used.
- The backend RFID service and upstream reader session remain shared application infrastructure. The page keeps its own connection ID, but the existing deployment limitation on concurrent reader sessions still applies.
