#!/usr/bin/env bash
# Execute production value/store/receipt transaction with real host files.
# Compiled on actual iPhoneOS SDK when running on macOS, distinct from GPU.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
appearance="$(cd "$here/../../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
inputs=("$appearance/BodyKitSelection.swift" "$appearance/BodyLookBook.swift"
    "$appearance/garage/NativeGarageKitStore.swift" "$appearance/garage/NativeGarageEditSession.swift"
    "$appearance/finish/NativeVehicleFinish.swift" "$here/../NativeFinishFileStore.swift" "$here/../NativeFinishEditSession.swift")
mkdir -p "$tmp/cache"
if [[ "$(uname -s)" == Darwin ]]; then
    compiler=(xcrun --sdk macosx swiftc)
    linker=()
else
    compiler=(swiftc)
    linker=(-use-ld=lld)
fi
"${compiler[@]}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" "${linker[@]}" \
    "${inputs[@]}" "$here/NativeFinishEditChecks.swift" -o "$tmp/finish-checks"
"$tmp/finish-checks"
if [[ "$(uname -s)" == Darwin ]]; then
    xcrun --sdk iphoneos swiftc -swift-version 5 -typecheck -parse-as-library \
       -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -module-cache-path "$tmp/cache-ios" "${inputs[@]}"
    printf 'NATIVE_FINISH_EDIT_IPHONEOS_SDK_PASS (typecheck only)\n'
fi
