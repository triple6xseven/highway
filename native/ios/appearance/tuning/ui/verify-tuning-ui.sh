#!/bin/bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tuning="$(cd "$here/.." && pwd)"
core="$(cd "$tuning/../.." && pwd)/core/tuning"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
sources=("$core/TuningSelection.swift" "$core/TuningSetup.swift" "$core/TuningStockData.generated.swift"
  "$tuning/NativeGarageTuningStore.swift" "$tuning/NativeGarageTuningEditSession.swift" "$tuning/NativeGarageSetupHandoff.swift"
  "$here/GarageTuningControlModel.swift" "$here/GarageTuningCatalog.swift")
case "${1:-}" in
  --host)
    node "$here/tests/generate-workshop-catalog.mjs"
    "${SWIFTC:-swiftc}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" "${sources[@]}" "$here/tests/GarageTuningControlChecks.swift" -o "$tmp/check"
    "$tmp/check"
    ;;
  --sdk)
    test "$(uname -s)" = Darwin
    sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -whole-module-optimization -emit-object \
      -module-name AshleyGarageTuningBoard -module-cache-path "$tmp/cache" -target arm64-apple-ios16.0 -sdk "$sdk" \
      "${sources[@]}" "$here/NativeGarageTuningBoardController.swift" -o "$tmp/board.o"
    file "$tmp/board.o" | grep -E 'Mach-O 64-bit object arm64'
    echo NATIVE_WORKSHOP_UIKIT_IPHONEOS_OBJECT_PASS
    ;;
  *) echo "usage: $0 --host | --sdk" >&2; exit 64;;
esac
