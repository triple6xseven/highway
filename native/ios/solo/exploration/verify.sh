#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/tests/source.mjs" "$tmp"
cmp "$tmp/NativeRelicCatalog.generated.swift" "$here/NativeRelicCatalog.generated.swift"
test "$(shasum -a 256 "$tmp/reflex-badge.bin" | cut -d' ' -f1)" = f79a71737a5b622cf624ff86959c124461f5a9577add60f0270e2ca85749d276
files=("$here/NativeRelicHunt.swift" "$here/NativeRelicCatalog.generated.swift" "$here/NativeRelicDrawPlan.swift")
opts=(-swift-version 5); if [[ $(uname -s) == Linux ]];then opts+=(-use-ld=lld);fi
"${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/cache" "${opts[@]}" "${files[@]}" "$here/tests/RelicChecks.swift" -o "$tmp/relic"
"$tmp/relic" "$tmp/oracle.json" "$tmp/reflex-badge.bin"
if [[ ${1:-} == --apple ]]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -O -whole-module-optimization -parse-as-library -emit-object -module-cache-path "$tmp/ios" -sdk "$sdk" -target arm64-apple-ios16.0 "${files[@]}" -o "$tmp/relic.o"
  file "$tmp/relic.o" |grep -E 'Mach-O 64-bit object arm64'
  echo NATIVE_RELIC_IPHONEOS_OBJECT_PASS
fi
if [[ -n ${2:-} ]]; then mkdir -p "$2";cp "$tmp/reflex-badge.bin" "$2/"; fi
