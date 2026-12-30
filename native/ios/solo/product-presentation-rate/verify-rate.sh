#!/usr/bin/env bash
set -euo pipefail
graph="$1";owner="$2";here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
node "$here/web-reference.mjs" "$owner"
"${SWIFTC:-swiftc}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$graph/NativeSoloSettings.swift" "$graph/NativeSoloCameraCatalogue.generated.swift" "$graph/NativeSoloSettingsStore.swift" "$graph/NativeSoloSettingsAdmission.swift" "$graph/NativePresentationRate.swift" "$graph/TickClock.swift" "$here/RateChecks.swift" -o "$tmp/host"
"$tmp/host"
