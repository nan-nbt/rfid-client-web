---
name: dialog-c2a3fd48c222fb94447e1ced
description: "Verification Tag compares the single inventory EPC with the barcode-selected Oracle row's composed RFID_CODE + DEM_MK EPC."
type: decision
modified: 2026-12-22T09:59:26.044Z
---

The database lookup returns Barcode, a 20-character RFID Code, and DEM. Verification Tag requires exactly one valid tag per manual one-shot inventory request; no multi-tag acceptance or continuous inventory. The operator enters a barcode to identify its Oracle row via the existing barcode lookup for the scanned tag's RFID code; Stored EPC is that row's RFID_CODE concatenated with DEM_MK. Verified only when Original EPC (the scanned 24-character EPC) exactly equals Stored EPC. Otherwise Unverified.
