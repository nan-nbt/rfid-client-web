# RFIDAPI Main Methods API Guide

**UHF reader connection, inventory, antenna and power control, EPC writing, and tag selection**  
Version 1.2.0 | December 2026

## General information

| Item | Description |
|---|---|
| Base path | `/api/uhf` |
| Request parameters | Query parameters for all endpoints, including `POST`. These methods do not take a JSON request body. |
| Authorization | Send `Authorization: Bearer <access-token>`. The token must be valid and contain the `default-roles-service` role. |
| Success response | `success`, `status_code`, `message`, `timestamp`, and a `data` object or array. |
| Error response | The same envelope with `success: false` and `error.message`. |

### Main methods summary

| Method | Endpoint | Description | Required parameters |
|---|---|---|---|
| `GET` | `/api/uhf/connect` | Connect to reader | `ip`, `port` |
| `GET` | `/api/uhf/disconnect` | Disconnect from reader | `connectionId` |
| `POST` | `/api/uhf/power` | Set reader power | `connectionId`, `power` |
| `GET` | `/api/uhf/power` | Read current reader power | `connectionId` |
| `GET` | `/api/uhf/antenna` | Read enabled antennas | `connectionId` |
| `POST` | `/api/uhf/antenna` | Set enabled antennas | `connectionId`; optional repeated `antennas`, optional `save` |
| `GET` | `/api/uhf/inventory` | Read inventory tags | `connectionId` |
| `POST` | `/api/uhf/write` | Write one EPC | `connectionId`, `epcCode` |
| `POST` | `/api/uhf/mask` | Set tag mask | `connectionId`, `bank`, `startAddress`, `data` |
| `POST` | `/api/uhf/unmask` | Clear tag mask | `connectionId`; `bank` defaults to `1` |
| `POST` | `/api/uhf/designate` | Designate a tag by EPC | `connectionId`, `epcCode` |

After connecting, use the returned `connection_id` as `connectionId` on later calls. One reader address and one remote client IP can each have only one active session at a time. Sessions are held in memory and end when disconnected or when the application stops.

## 1. Connect to reader

### Request

```http
GET /api/uhf/connect?ip={reader-ip}&port={reader-port}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `ip` | String | Yes | Reader IP address. |
| `port` | Unsigned integer | Yes | Reader TCP port. |

### Example

```http
GET /api/uhf/connect?ip=192.0.2.10&port=8888
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<DeviceConnectionData>`

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "device_address": "192.0.2.10:8888",
    "connection_id": "<connection-id>",
    "message": "Connected"
  }
}
```

`connection_id` identifies the active session and is required by the other reader methods.

### Errors

- `400 Bad Request`: This client already has a connection, the reader is already in use, or the client address could not be identified.
- `502 Bad Gateway`: The API could not connect to the reader.

## 2. Disconnect from reader

### Request

```http
GET /api/uhf/disconnect?connectionId={connection-id}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Session ID returned by Connect. |

### Example

```http
GET /api/uhf/disconnect?connectionId=<connection-id>
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<DeviceConnectionData>`. The response includes the reader address, a `connection_id` of `null`, and the message `Disconnected`. The session is removed.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "device_address": "192.0.2.10:8888",
    "connection_id": null,
    "message": "Disconnected"
  }
}
```

### Errors

- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The API could not disconnect from the reader.

## 3. Read reader power

### Request

```http
GET /api/uhf/power?connectionId={connection-id}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |

### Example

```http
GET /api/uhf/power?connectionId=<connection-id>
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<PowerData>`. `data.power` is the current reader power in dBm and `data.message` is `Read reader power successful`.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "power": 12,
    "message": "Read reader power successful"
  }
}
```

### Errors

- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The reader did not return its current power.

## 4. Set reader power

### Request

```http
POST /api/uhf/power?connectionId={connection-id}&power={value}&save={true-or-false}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |
| `power` | Integer | Yes | API accepts values from `0` to `255`. The supported and useful range depends on the reader model. The interactive console input is limited to `0`–`30`. |
| `save` | Boolean | No | Persist the power setting on the reader when `true`; defaults to `false`. In the console, use the **Persist Setting** switch. |

### Example

```http
POST /api/uhf/power?connectionId=<connection-id>&power=20&save=false
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<PowerData>`. `data.power` is the requested power and `data.message` is `Set reader power successful`.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "power": 20,
    "message": "Set reader power successful"
  }
}
```

### Errors

- `400 Bad Request`: Power is outside `0`–`255`.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The reader rejected the power change.

## 5. Read enabled antennas

### Request

```http
GET /api/uhf/antenna?connectionId={connection-id}
```

Returns enabled antenna numbers as an integer array. Antenna numbers range from 1 to 16.

### Set enabled antennas

```http
POST /api/uhf/antenna?connectionId={connection-id}&antennas=1&antennas=3&save=false
```

Pass antenna numbers as repeated `antennas` query parameters. The supplied set replaces the current antenna selection; omit `antennas` to disable all antennas. Values must be unique integers from 1 to 16. `save` is optional and defaults to `false`; set it to `true` to retain the setting after power loss.

### Success response

The `data.antennas` array contains enabled antenna numbers. The response also includes a `data.message` describing the operation.

### Errors

- `400 Bad Request`: More than 16 antenna values were provided, antenna numbers are outside 1–16, or duplicates were provided.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The reader failed to get or set antenna status.

## 6. Read inventory tags

### Request

```http
GET /api/uhf/inventory?connectionId={connection-id}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |

The API scans for approximately 500 ms. Records are deduplicated by the EPC/TID pair: repeated reads of the same pair count once, while two tags with the same EPC and different TIDs remain separate records. If a mask or designation is active, the result is filtered to matching tags. An empty array means no tag was read or no read tag matched the active mask.

### Example

```http
GET /api/uhf/inventory?connectionId=<connection-id>
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<List<UhfTagInfo>>`. EPC values are compact hexadecimal strings. The returned field order is `tid`, `epc`, `ant`, `rssi`, `pc`, `user`, `sensor`. The reader may not provide every value; unsupported or unread fields can be empty strings.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": [
    {
      "tid": "E28068942000502D4F99C4F6",
      "epc": "0092000000000000AAC50000",
      "ant": "1",
      "rssi": "-34.3",
      "pc": "",
      "user": "",
      "sensor": ""
    }
  ]
}
```

### Errors

- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The reader could not start an inventory scan.

## 7. Write one EPC

### Request

```http
POST /api/uhf/write?connectionId={connection-id}&epcCode={24-hex-character-EPC}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |
| `epcCode` | String | Yes | EPC of exactly 24 hexadecimal characters (12 bytes). Ordinary spaces are removed before validation. |

### Example

```http
POST /api/uhf/write?connectionId=<connection-id>&epcCode=0092000000000000AAC50000
Authorization: Bearer <access-token>
```

The API issues one native write command; it does not first inventory and then loop through every tag. When a mask or designation is active, the command uses that selector so nonmatching tags are excluded. A selector can match more than one physical tag, and the reader controls which matching tag responds to the single command. Without an active selector, no tag filter is sent. Verify the result with Inventory.

### Success response

Return type: `CommonResult<TagOperationData>`. `data.epc` is the compact hexadecimal EPC, and `data.message` is `Tag write successful`.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "epc": "0092000000000000AAC50000",
    "message": "Tag write successful"
  }
}
```

### Errors

- `400 Bad Request`: EPC is not exactly 24 hexadecimal characters.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The reader did not complete the write.

## 8. Set tag mask

### Request

```http
POST /api/uhf/mask?connectionId={connection-id}&bank={1-3}&startAddress={byte-offset}&data={hex-bytes}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |
| `bank` | Integer | Yes | Memory bank: `1` = EPC, `2` = TID, `3` = USER. |
| `startAddress` | Integer | Yes | Zero-based byte offset within the selected bank. |
| `data` | String | Yes | One or more hexadecimal bytes to match. Spaces are accepted and ignored. |

### Memory bank and address

For EPC memory, bytes `0`–`1` hold CRC and bytes `2`–`3` hold PC; EPC data begins at byte offset `4`. TID and USER matching begin at byte offset `0`. **Start Address is a byte offset, not a bit offset.** The interactive console selects the address automatically: `4` for EPC and `0` for TID or USER.

Short match data matches a prefix at the selected address and may match multiple tags. A mask is held for the active connection, replaces the previous mask/designation, and is not saved to the tag or reader. Inventory scans and filters its results against the mask; Write sends the mask as a reader selector.

### Example

Match EPC values beginning with `0092`:

```http
POST /api/uhf/mask?connectionId=<connection-id>&bank=1&startAddress=4&data=0092
Authorization: Bearer <access-token>
```

For a narrower match, provide the complete EPC:

```http
POST /api/uhf/mask?connectionId=<connection-id>&bank=1&startAddress=4&data=0092000000000000AAC50000
```

### Success response

Return type: `CommonResult<MaskData>`. `data.memory_bank` is the integer bank value (`1` = EPC, `2` = TID, `3` = USER); `data.match_bytes` is the compact hexadecimal match value.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "memory_bank": 1,
    "match_bytes": "0092",
    "message": "Tag mask successful"
  }
}
```

### Errors

- `400 Bad Request`: Bank is not `1`–`3`, address is negative, or match data is empty/invalid hexadecimal.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The API could not set the mask.

## 9. Clear tag mask

### Request

```http
POST /api/uhf/unmask?connectionId={connection-id}&bank={1-3}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |
| `bank` | Integer | No | Memory bank whose mask to clear: `1` = EPC, `2` = TID, `3` = USER. Defaults to `1`. Use the same bank that was set by Mask. |

### Example

```http
POST /api/uhf/unmask?connectionId=<connection-id>&bank=1
Authorization: Bearer <access-token>
```

Use bank `1` to clear a designation, because a designation is an EPC-bank mask. Clearing a different bank does not clear an active mask stored for another bank.

### Success response

Return type: `CommonResult<UnmaskData>`. `data.memory_bank` is the integer bank value (`1` = EPC, `2` = TID, `3` = USER). This response does not include match bytes.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "memory_bank": 1,
    "message": "Tag mask clear successful"
  }
}
```

### Errors

- `400 Bad Request`: Bank is not `1`–`3`.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The API could not clear the mask.

## 10. Designate tag

### Request

```http
POST /api/uhf/designate?connectionId={connection-id}&epcCode={24-hex-character-EPC}
```

| Parameter | Type | Required | Description |
|---|---|---:|---|
| `connectionId` | String | Yes | Active reader session ID. |
| `epcCode` | String | Yes | Exact EPC to select: 24 hexadecimal characters (12 bytes). Ordinary spaces are removed before validation. |

Designation is a convenience operation equivalent to a complete EPC mask using bank `1` and start address `4`. It replaces the previous mask or designation and affects Inventory and Write. Use Unmask with bank `1` to clear it.

### Example

```http
POST /api/uhf/designate?connectionId=<connection-id>&epcCode=0092000000000000AAC50000
Authorization: Bearer <access-token>
```

### Success response

Return type: `CommonResult<MaskData>`. `data.memory_bank` is `1` (EPC), `data.match_bytes` is the compact hexadecimal EPC, and `data.message` is `Tag designate successful`.

```json
{
  "success": true,
  "status_code": 200,
  "message": "OK",
  "timestamp": "<UTC timestamp>",
  "data": {
    "memory_bank": 1,
    "match_bytes": "0092000000000000AAC50000",
    "message": "Tag designate successful"
  }
}
```

### Errors

- `400 Bad Request`: EPC is not exactly 24 hexadecimal characters.
- `404 Not Found`: The connection ID is unknown.
- `502 Bad Gateway`: The API could not designate the EPC.

## Common errors

| HTTP status | Meaning |
|---:|---|
| `400 Bad Request` | An argument is missing or invalid. Read `error.message` for details. |
| `401 Unauthorized` | Bearer token is missing, expired, or invalid. |
| `403 Forbidden` | Token does not contain `default-roles-service`. |
| `404 Not Found` | Connection ID was not found, or the requested operation could not find its target. |
| `502 Bad Gateway` | Reader connection or hardware operation failed. |

For interactive requests, open the application root (`/`). The console shows the request URL, status, duration, and response body. Its main-method controls use the same parameters described above.
