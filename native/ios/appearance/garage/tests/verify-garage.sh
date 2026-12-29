#!/usr/bin/env bash
# Host executes the production store and edit state machine on real files.
# Apple jobs also typecheck that same source against the installed iPhoneOS SDK.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
appearance="$(cd "$here/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
inputs=("$appearance/BodyKitSelection.swift" "$appearance/BodyLookBook.swift"
    "$here/../NativeGarageKitStore.swift" "$here/../NativeGarageEditSession.swift")
mkdir -p "$tmp/cache"
if [[ "$(uname -s)" == Darwin ]]; then
    compiler=(xcrun --sdk macosx swiftc)
    linker=()
else
    compiler=(swiftc)
    linker=(-use-ld=lld)
fi
"${compiler[@]}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" "${linker[@]}" \
    "${inputs[@]}" "$here/NativeGarageEditChecks.swift" -o "$tmp/garage-checks"
"$tmp/garage-checks"
if [[ "$(uname -s)" == Darwin ]]; then
    xcrun --sdk iphoneos swiftc -swift-version 5 -typecheck -parse-as-library \
       -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -module-cache-path "$tmp/cache-ios" "${inputs[@]}"
    printf 'NATIVE_GARAGE_EDIT_IPHONEOS_SDK_PASS (typecheck only)\n'
fi
