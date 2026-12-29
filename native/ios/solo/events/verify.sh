#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$here"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
node generate-storm-roads.mjs --check
node generate-city-routes.mjs --check
node tests/oracle.mjs "$tmp/oracle"
node tests/city-oracle.mjs "$tmp/oracle"
src=(SoloDrift.swift Academy.swift StormRun.swift StormRoads.generated.swift CityTimedEvents.swift CityEventRoutes.generated.swift EventHUD.swift)
if [[ "${1:---host}" == --apple ]]; then
    test "$(uname -s)" = Darwin
    sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$sdk" -typecheck "${src[@]}"
    echo SOLO_EVENTS_IPHONEOS_UIKIT_PASS
    xcrun --sdk macosx swiftc -O "${src[@]}" tests/Checks.swift -o "$tmp/check"
else
    test "${1:---host}" = --host
    sw="${SWIFTC:-swiftc}"; flags=()
    if [[ "$(uname -s)" == Linux ]];then flags+=(-use-ld=lld);fi
    "$sw" -O -module-cache-path "${SWIFT_MODULE_CACHE:-$tmp/cache}" "${flags[@]}" "${src[@]}" tests/Checks.swift -o "$tmp/check"
fi
"$tmp/check" "$tmp/oracle"
