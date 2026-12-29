#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/tests/oracle.mjs" "$tmp/oracle.json"
files=("$here/../RelayProtocol.swift" "$here/RelaySendWindow.swift" "$here/RelaySocketTransport.swift")
opts=(-swift-version 5);if [[ $(uname -s) == Linux ]];then opts+=(-use-ld=lld);fi
"${SWIFTC:-swiftc}" -module-cache-path "$tmp/cache" "${opts[@]}" -O "${files[@]}" "$here/tests/RelayTransportChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/oracle.json"
if [[ ${1:-} == --apple ]];then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -O -whole-module-optimization -parse-as-library -emit-object -module-cache-path "$tmp/ios" -sdk "$sdk" -target arm64-apple-ios16.0 "${files[@]}" -o "$tmp/transport.o"
  file "$tmp/transport.o" |grep -E 'Mach-O 64-bit object arm64'
  echo NATIVE_RELAY_TRANSPORT_IPHONEOS_OBJECT_PASS
fi
