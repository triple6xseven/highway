#!/usr/bin/env bash
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);lab=$(cd "$q/../.."&&pwd);world="$lab/world";root=$(git -C "$q" rev-parse --show-toplevel)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
swift=${SWIFTC:-swiftc}
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/archive.swift"
python3 "$q/make-nonactivation-session.py" "$tmp/session.swift"
inputs=()
while read -r sha path; do
 case "$path" in
  */vehicle-session/tests/CityVehicleSessionChecks.swift) continue;;
  */world/CityTileArchive.swift) inputs+=("$tmp/archive.swift");;
  */world/vehicle-session/CityVehicleSession.swift) inputs+=("$tmp/session.swift");;
  *) inputs+=("$root/$path");;
 esac
done < "$world/platform-qualification/swift-sha256.txt"
"$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${inputs[@]}" "$q/NonactivationChecks.swift" -o "$tmp/host"
a="$lab/package/advanced-preview-x33"
python3 "$a/stage_preview_assets.py" extract "$a/Highway-X33-PreviewAssets.tar.gz" "$tmp/GeneratedPreviewAssets"
"$tmp/host" "$world/fixtures/HeliosOrbitalTiles.json" "$tmp/GeneratedPreviewAssets/CityPracticeAdvancedAssetsV1/terrain-west.json" "$world/helios-expansion-data-x36/terrain-helios-13.json"
