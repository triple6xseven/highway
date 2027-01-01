#!/usr/bin/env bash
set -euo pipefail
d="$(cd "$(dirname "$0")" && pwd)"; ios="$(cd "$d/../.." && pwd)"; ng="$ios/nextgen"; t="$(mktemp -d)"
trap 'rm -rf -- "$t"' EXIT
base="${1:?authenticated Build51 graph}"; python3 -B "$ios/nextgen-sport/project-source.py" "$base" "$t/source"
python3 -B "$ios/nextgen/interface/overlay.py" "$base" "$t/folio"
python3 -B "$ios/nextgen-sport/overlay.py" "$base" "$t/folio" "$t/sport"
python3 -B "$ios/nextgen-live/overlay.py" "$t/sport" "$t/live"
python3 -B "$d/overlay.py" "$t/live/TidalDistrictMesh.swift" "$t/Mesh.swift" "$ios/nextgen-contact/TidalWorldSurface.swift" "$t/Surface.swift"
sed -n '/^private typealias P=/,$p' "$t/live/TidalDistrictMesh.swift" | sed 's/enum TidalDistrictCompiler/enum TidalOldDistrictCompiler/' >"$t/base.txt"
{ echo 'import Foundation'; cat "$t/base.txt"; } >"$t/MeshOld.swift"
cp "$t/live/TidalPreparedDistrict.swift" "$t/Prepared.swift"
cat >> "$t/Prepared.swift" <<'SW'
extension TidalPreparedDistrict{
    init(hostMesh m:TidalDistrictMesh)throws {
        mesh=m;field=try TidalWorldSurface(mesh:m);obstacles=try TidalObstacleField(mesh:m)
        topology=try HAWorldTopology(HATidalSwitchyard.district())
    }
}
SW
python3 -B "$d/host-session58.py" "$ios/solo/tidal-device-refusal-telemetry/overlay.py" "$t/live/TidalSportSession.swift" "$t/Session58.swift"
python3 -B "$d/diagnostics.py" "$t/Session58.swift" "$t/Tagged.swift"
cp "$d/Checks.swift.txt" "$t/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  "$t/source/"*.swift "$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" \
  "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" \
  "$ng/biomes/TidalBiomeField.swift" "$t/Mesh.swift" "$t/MeshOld.swift" "$t/Surface.swift" \
  "$ios/nextgen-contact/TidalObstacleField.swift" "$t/Prepared.swift" "$ios/nextgen-sport/TidalGroundedImpact.swift" \
  "$t/Tagged.swift" "$t/Checks.swift" -o "$t/check"
"$t/check"
