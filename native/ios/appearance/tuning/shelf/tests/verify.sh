#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
shelf="$(dirname "$here")"; tune="$(dirname "$shelf")"; app="$(dirname "$tune")"
ios="$(dirname "$app")"; core="$ios/core/tuning"
sources=("$core/TuningSelection.swift" "$core/TuningSetup.swift" "$core/TuningStockData.generated.swift"
  "$app/BodyKitSelection.swift" "$app/BodyLookBook.swift"
  "$tune/NativeGarageTuningStore.swift" "$tune/NativeGarageTuningEditSession.swift"
  "$shelf/NativeGarageSetupShelf.swift" "$shelf/NativeGarageSetupShelfController.swift")
if [[ ${1:-} == --ios-sdk ]]; then
  sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "${sources[@]}"
  echo 'NATIVE_SETUP_SHELF_UIKIT_IPHONEOS_PASS'
else
  work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
  node "$here/oracle.mjs" "$work/oracle.json"
  "${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$work/cache" -o "$work/check" "${sources[@]}" "$here/SetupShelfChecks.swift"
  "$work/check" "$work/oracle.json"
fi
