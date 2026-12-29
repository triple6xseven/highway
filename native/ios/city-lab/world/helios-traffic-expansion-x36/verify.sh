#!/usr/bin/env bash
# Host source parity only. Inputs are unchanged X34 parked resource and
# original six-tile physical archive (used to prove atomic refusal).
set -euo pipefail
[[ $# == 3 ]] || { echo "usage: verify.sh PINNED_THREE_DIR X34_PARKED_PACK X25_WEST_ARCHIVE" >&2; exit 2; }
here="$(cd "$(dirname "$0")" && pwd)"; world="$(cd "$here/.." && pwd)"; root="$(cd "$world/../../../.." && pwd)"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
node "$here/capture.mjs" "$tmp" "$1"
cmp "$here/summary.json" "$tmp/summary.json"
files=()
while read -r hash path; do
 [[ "$path" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 files+=("$root/$path")
done < "$world/platform-qualification/swift-sha256.txt"
files+=("$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift" "$world/vehicle-traffic-parked-x34/CityParkedTrafficArchive.swift" "$world/vehicle-traffic-parked-x34/CityParkedTrafficAuthority.swift")
"${SWIFTC:-swiftc}" -O -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "${files[@]}" "$here/TrafficChecks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/registry.json" "$tmp/oracle.json" "$2" "$3"
