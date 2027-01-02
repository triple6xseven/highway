#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");source=$(realpath "$2");out=$(realpath -m "$3")
[[ ! -e "$out" && "$out" != "$repo" && "$out/" != "$repo/"* ]]
[[ $(uname -s) == Linux ]] || { echo 'This is a portable Linux host witness, not Apple SDK/Metal qualification.' >&2; exit 1; }
cmp "$source/generated/MANIFEST.json" "$here/VISUAL-SOURCE-MANIFEST.json"
python3 -B "$here/verify-visual-resources.py" "$repo" "$source" --check-only
mkdir -p "$out"
python3 -B "$here/materialize-visual.py" "$repo" "$out/overlay"
base="$repo/native/ios/solo/highway";events="$repo/native/ios/solo/events";overlay="$out/overlay"
swiftc=${SWIFTC:-swiftc}
common=(-O -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$out/cache")
core=("$overlay/SoloHighwayRoute.swift" "$overlay/SoloHighwaySceneryPlan.swift" "$overlay/SoloHighwayLifePlan.swift" "$base/SoloHighwayTraffic.swift" "$base/SoloHighwaySceneryAssets.swift")
"$swiftc" --version | tee "$out/compiler.txt"
"$swiftc" "${common[@]}" -D HIGHWAY_NATIVE_SWITCHBACK_SOURCE "${core[@]}" "$events/SoloDrift.swift" "$overlay/host-support/Academy.swift" "$here/SwitchbackVisualChecks.swift" -o "$out/switchback-check"
"$out/switchback-check" "$source/generated" | tee "$out/host-results.txt"
# Existing old no-flag build cannot depend on the new Academy leaf.
"$swiftc" "${common[@]}" "${core[@]}" "$base/SoloHighwaySceneryChecks.swift" -o "$out/old-highway-check"
"$out/old-highway-check" "$source/generated" "$source/old-highway-scene-fixtures.json" | tee -a "$out/host-results.txt"
