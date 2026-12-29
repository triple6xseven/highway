#!/bin/sh
# Compile the actual finish controller using the actual garage implementation.
# No Xcode project, package creation, display or simulator assertion.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
finish=$(CDPATH= cd -- "$here/.." && pwd)
appearance=$(CDPATH= cd -- "$finish/.." && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-finish-ui.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
case "${1:-}" in
  --host)
    swiftc -module-cache-path "$tmp/cache" -swift-version 5 -parse-as-library \
      "$finish/NativeVehicleFinish.swift" "$here/FinishHexEditor.swift" "$here/tests/FinishHexEditorChecks.swift" \
      -o "$tmp/editor"
    "$tmp/editor"
    ;;
  --sdk)
    test "$(uname -s)" = Darwin
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -whole-module-optimization -parse-as-library -emit-object \
      -module-name AshleyGarageFinishBoard -module-cache-path "$tmp/cache" -sdk "$sdk" -target arm64-apple-ios16.0 \
      "$appearance/BodyKitSelection.swift" "$appearance/BodyLookBook.swift" "$appearance/looks/NativeBodyLookShelfStore.swift" \
      "$appearance/garage/NativeGarageKitStore.swift" "$appearance/garage/NativeGarageEditSession.swift" \
      "$appearance/ui/GarageBodyBoardModel.swift" "$appearance/ui/ZxcBodyBoardCatalog.swift" "$appearance/ui/NativeGarageBodyBoardController.swift" \
      "$finish/NativeVehicleFinish.swift" "$finish/session/NativeFinishFileStore.swift" "$finish/session/NativeFinishEditSession.swift" \
      "$here/FinishHexEditor.swift" "$here/NativeFinishBoardController.swift" -o "$tmp/board.o"
    test -s "$tmp/board.o"
    file "$tmp/board.o" | grep -E 'Mach-O 64-bit object arm64'
    echo ZXC_GARAGE_FINISH_UIKIT_IPHONEOS_OBJECT_PASS
    ;;
  *) echo "usage: $0 --host | --sdk" >&2; exit 64;;
esac
