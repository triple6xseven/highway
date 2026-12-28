#!/bin/sh
# Portable optimized stage model and local checkpoint/export tests; optional SDK sampler check.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -f "$tmp/checks"; rmdir "$tmp"' EXIT
swiftc -O -swift-version 5 -parse-as-library "$here/../NativePracticeDiagnostics.swift" "$here/PracticeDiagnosticsChecks.swift" -o "$tmp/checks"
"$tmp/checks"
if [ "${1:-}" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$here/../NativePracticeDiagnostics.swift"
    printf '%s\n' 'Native practice diagnostics actual iPhoneOS SDK sampler typecheck (not runtime)'
fi
