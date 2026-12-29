#!/bin/sh
# No package, Xcode project, simulator model selection or game executable.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
appearance=$(CDPATH= cd -- "$here/.." && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-board.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
case "${1:-}" in
  --host)
    node "$here/tests/generate-zxc-board.mjs" --oracle "$tmp/board.json"
    swiftc -module-cache-path "$tmp/cache" -swift-version 5 -parse-as-library "$appearance/BodyKitSelection.swift" "$here/GarageBodyBoardModel.swift" \
      "$here/ZxcBodyBoardCatalog.swift" "$here/tests/GarageBodyBoardModelChecks.swift" -o "$tmp/board"
    "$tmp/board" "$tmp/board.json"
    ;;
  --sdk)
    # Compile actual objects against the genuine iPhoneOS UIKit headers
    # AND garage implementation, never a stub or a #if canImport(UIKit) skip.
    test "$(uname -s)" = Darwin
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -whole-module-optimization -parse-as-library -emit-object \
      -module-name AshleyGarageBodyBoard -module-cache-path "$tmp/cache" -sdk "$sdk" -target arm64-apple-ios16.0 \
      "$appearance/BodyKitSelection.swift" "$appearance/BodyLookBook.swift" \
      "$appearance/garage/NativeGarageKitStore.swift" "$appearance/garage/NativeGarageEditSession.swift" \
      "$appearance/looks/NativeBodyLookShelfStore.swift" \
      "$here/GarageBodyBoardModel.swift" "$here/ZxcBodyBoardCatalog.swift" "$here/NativeGarageBodyBoardController.swift" \
      -o "$tmp/board.o"
    test -s "$tmp/board.o"
    file "$tmp/board.o" | grep -E 'Mach-O 64-bit object arm64'
    echo ZXC_GARAGE_UIKIT_IPHONEOS_OBJECT_PASS
    ;;
  *) echo "usage: $0 --host | --sdk" >&2; exit 64;;
esac
