#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
graph="$1"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cp "$here/MenuChecks.swift.txt" "$tmp/MenuChecks.swift"
cp "$here/ClockChecks.swift.txt" "$tmp/ClockChecks.swift"
files=()
for f in NativeModeSwitchOwner NativeSoloLaunchCatalog NativeSoloLaunchSource.generated NativeSoloLaunchGate NativeSoloEditionMenuPublication SliceAsset; do files+=("$graph/$f.swift"); done
"${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 -DHIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -DHIGHWAY_TIDAL_LIVE_CANDIDATE "${files[@]}" "$tmp/MenuChecks.swift" -o "$tmp/menu"
"$tmp/menu"
"${SWIFTC:-swiftc}" -O -parse-as-library "$here/TidalLiveClock.swift" "$tmp/ClockChecks.swift" -o "$tmp/clock"
"$tmp/clock"
cp "$here/DiagnosticsChecks.swift.txt" "$tmp/DiagnosticsChecks.swift"
"${SWIFTC:-swiftc}" -O -parse-as-library "$here/TidalLiveDiagnostics.swift" "$tmp/DiagnosticsChecks.swift" -o "$tmp/diagnostics"
"$tmp/diagnostics"
