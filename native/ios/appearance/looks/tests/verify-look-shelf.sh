#!/usr/bin/env bash
# Execute real app-local persistence and exact row/identity rules on host.
# macOS also typechecks the production sources against actual iPhoneOS SDK.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
appearance="$(cd "$here/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
inputs=("$appearance/BodyKitSelection.swift" "$appearance/BodyLookBook.swift"
    "$appearance/garage/NativeGarageKitStore.swift" "$here/../NativeBodyLookShelfStore.swift")
mkdir -p "$tmp/cache"
if [[ "$(uname -s)" == Darwin ]]; then
    compiler=(xcrun --sdk macosx swiftc)
    linker=()
else
    compiler=(swiftc); linker=(-use-ld=lld)
fi
"${compiler[@]}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" "${linker[@]}" \
    "${inputs[@]}" "$here/NativeBodyLookShelfChecks.swift" -o "$tmp/look-checks"
"$tmp/look-checks"
if [[ "$(uname -s)" == Darwin ]]; then
    xcrun --sdk iphoneos swiftc -swift-version 5 -typecheck -parse-as-library \
       -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -module-cache-path "$tmp/cache-ios" "${inputs[@]}"
    printf 'NATIVE_BODY_LOOK_SHELF_IPHONEOS_SDK_PASS (typecheck only)\n'
fi
