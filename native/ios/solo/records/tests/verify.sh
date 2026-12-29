#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
dir="$(dirname "$here")"
sources=("$dir"/*.swift)
node "$here/generate-catalog.mjs"
if [[ ${1:-} == --ios-sdk ]]; then
  sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "${sources[@]}"
  echo 'NATIVE_SOLO_RECORD_IPHONEOS_PASS'
else
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  node "$here/oracle.mjs" "$work/oracle.json"
  "${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$work/cache" -o "$work/check" "${sources[@]}" "$here/RecordsChecks.swift"
  "$work/check" "$work/oracle.json"
fi
