#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/tests/oracle.mjs" "$tmp"
cmp "$here/NativeLightNodes.generated.swift" "$tmp/NativeLightNodes.generated.swift"
files=("$here/NativeLightNodes.generated.swift" "$here/NativeLightCourse.swift")
opts=();if [[ $(uname -s) == Linux ]];then opts+=(-use-ld=lld);fi
"${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$tmp/cache" "${opts[@]}" -O "${files[@]}" "$here/tests/LightCourseChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp/oracle.json"
node "$here/tests/heat-oracle.mjs" "$tmp"
files+=("$here/NativeLightHeat.swift")
"${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$tmp/cache" "${opts[@]}" -O "${files[@]}" "$here/tests/LightHeatChecks.swift" -o "$tmp/heat"
"$tmp/heat" "$tmp/heat.json"
node "$here/tests/round-oracle.mjs" "$tmp"
files+=("$here/NativeLightRound.swift" "$here/NativeLightCue.swift")
"${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$tmp/cache" "${opts[@]}" -O "${files[@]}" "$here/tests/LightRoundChecks.swift" -o "$tmp/round"
"$tmp/round" "$tmp/round.json"
if [[ ${1:-} == --apple ]];then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -O -whole-module-optimization -parse-as-library -emit-object -module-cache-path "$tmp/ios" -sdk "$sdk" -target arm64-apple-ios16.0 "${files[@]}" -o "$tmp/course.o"
  file "$tmp/course.o" |grep -E 'Mach-O 64-bit object arm64'
fi
