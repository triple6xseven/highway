# My setups — native Workshop shelf

Source: `src/garage-setups.js` and `src/garage-setup-library.js`. Eight local slots **per vehicle**, 24 lowercase hexadecimal digits per row, labels validated against JS UTF-16/NFC/scalar bounds and NFKC + Unicode default lowercase duplicate detection. Stable identity is not the label, row index, asset or render ID.

The bank holds the original versioned `TuningSelection` (preset, parked custom offsets, tyre compound, fitted hardware and advanced dials). **Save equipped setup** and **Replace** snapshot the current durable future-drive tune, never an unapplied Workshop draft. Choosing a row previews the calculated setup without modifying a bank or a tune. Rename, Replace and Delete require explicit confirmation. **Use for future drives** rechecks the exact row *and* current tune revision, including no-op cases. It saves the selected mechanical value, not a live owner receipt; it does not install a simulation configuration or change a drive. Cancel/close discards the choice and pending action without a write.

## Existing Native Lab host

For the existing exclusive garage session, use its private app save directory and the **same** `NativeGarageTuningFileStore` as Workshop. Do not mount over a live edit. No new application, renderer, game loop or integration into a shared City file:

```swift
let shelf = NativeGarageSetupShelf(directory: directory, tuning: tuningFile)
let child = try NativeGarageSetupShelfController.attach(
    to: garageParent, vehicleID: vehicleID, shelf: shelf,
    isCurrent: isSameEditableGarageSession,
    didClose: clearChildFromGarageOwner
)
// On scene/vehicle change or Back, after synchronizing host scope:
child.close()
```

The scope predicate must check the actual current vehicle/session, not simply return true. A stale board or alert cannot submit an action after close, removal or loss of the owner scope. The controller does not change screen state elsewhere. No camera, physics, frame callback, GPU allocation or network operation exists in this path. Staging and labels use the original source semantics; confirmation explicitly describes future drives because current shipping physics is stock-only.

## Record contract

One bounded `Highway.NamedSetups.v1/bank-<vehicleID>.hgss` per car, distinct from equipped tune and body look files. Header HGSS + big-endian CRC-32 of canonical JSON; maximum whole file 16 KiB, at most eight rows, strictly increasing revision and last-change stamp per live row. Version, vehicle, exact tuning source and ruleset, typed tune and IDs are checked. Truncation, unexpected keys, duplicate keys, alternate encoding, wrong identity, damaged checksum, oversized data and nonregular files fail closed and are never silently replaced. CRC detects accidental damage, not tampering. Empty banks persist as revision tombstones. Disjoint edits can merge by stable row ID; conflicting edits, including rename ABA and stale no-op, are rejected. No cross-process or external-writer promise. No whole web-profile import; this is a native private local bank.

## Verification

Run `bash native/ios/appearance/tuning/shelf/tests/verify.sh` (Node and Swift). It generates a temporary oracle by **executing** the original JS functions against 33 cars, including the ZXC-only RAW parked build. Native tests exercise actual save/reload and two owner instances, Unicode/capacity, mutation guards/ABA, wrong vehicle, stale fitted values, corruption and deletion. For Apple SDK UIKit compilation run the same script with `--ios-sdk` on Xcode. The Linux run does not compile UIKit or demonstrate interactive presentation on a physical iPhone.
