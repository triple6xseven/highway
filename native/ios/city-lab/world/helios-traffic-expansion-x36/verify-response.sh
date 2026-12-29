#!/usr/bin/env bash
# Explicitly host-only: generates the separately reviewed X36 archive overlay
# into temporary storage; it never replaces the live source/session/pack.
set -euo pipefail
[[ $# == 2 || $# == 3 ]] || { echo "usage: verify-response.sh PINNED_THREE_DIR X36_WORLD_DIR [SEALED_NPC_TERRAIN_FILE]" >&2; exit 2; }
here="$(cd "$(dirname "$0")"&&pwd)"; world="$(cd "$here/.."&&pwd)"; physics="$world/../../core/physics"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
node "$here/capture.mjs" "$tmp" "$1"
cmp "$here/summary.json" "$tmp/summary.json"
python3 "$2/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/archive.swift"
scope="$2/helios-expansion-data-x36/terrain-helios-13.json"
files=("$tmp/archive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" "$world/vehicle-traffic-qualification/CityTrafficRegistry.swift")
args=(-O -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
"${SWIFTC:-swiftc}" "${args[@]}" "${files[@]}" "$world/vehicle-traffic-qualification/CityTrafficResponse.swift" "$here/ResponseChecks.swift" -o "$tmp/old"
"$tmp/old" "$tmp/registry.json" "$tmp/stage.json" "$scope"
if [[ $# == 3 ]]; then
 # Third arg is the peer-reviewed immutable traffic-only asset. Load its
 # genuine decoder from the same directory; no renderer data is accepted.
 terrainDir="$(cd "$(dirname "$3")" && pwd)"
 python3 "$here/make-response-probe.py" "$tmp/response.swift"
 "${SWIFTC:-swiftc}" "${args[@]}" -D X36_TRAFFIC_TERRAIN "${files[@]}" "$terrainDir/CityTrafficOnlyTerrain.swift" "$tmp/response.swift" "$here/ResponseChecks.swift" -o "$tmp/expanded"
 "$tmp/expanded" "$tmp/registry.json" "$tmp/stage.json" "$scope" "$3"
 # Original callers pass no optional ground; retain their exact missing-
 # neighbour refusals, hidden/lifecycle history, retire and stale leases.
 oldTests="$world/vehicle-traffic-qualification/tests"
 node "$oldTests/generate-traffic-oracle.mjs" "$tmp/old-registry.json" "$tmp/old-oracle.json"
 cmp "$tmp/registry.json" "$tmp/old-registry.json"
 # The historical west exporter references a script absent from this
 # branch. Read the actual byte-identical physical resource shipped in X33.
 tar -xzOf "$world/../package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz" CityPracticeAdvancedAssetsV1/terrain-west.json > "$tmp/west.json"
 [[ $(sha256sum "$tmp/west.json" | cut -d' ' -f1) == f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8 ]]
 "${SWIFTC:-swiftc}" "${args[@]}" "${files[@]}" "$terrainDir/CityTrafficOnlyTerrain.swift" "$tmp/response.swift" "$oldTests/CityTrafficChecks.swift" -o "$tmp/legacy-suite"
 "$tmp/legacy-suite" "$tmp/registry.json" "$tmp/west.json" "$tmp/old-oracle.json"
 if [[ ${X36_CHECK_TRAFFIC_MUTATION:-0} == 1 ]]; then
  ulimit -c 0 || true
  python3 - "$tmp/response.swift" "$tmp/mutated.swift" <<'MUTANT'
from pathlib import Path
import sys
p=Path(sys.argv[1]).read_text()
a='trafficGround?.baseElevation(x:car.x,z:sample.at)'
assert p.count(a)==1
Path(sys.argv[2]).write_text(p.replace(a,'trafficGround?.baseElevation(x:b.x,z:b.z)'))
MUTANT
  "${SWIFTC:-swiftc}" "${args[@]}" -D X36_TRAFFIC_TERRAIN "${files[@]}" "$terrainDir/CityTrafficOnlyTerrain.swift" "$tmp/mutated.swift" "$here/ResponseChecks.swift" -o "$tmp/mutant"
  if "$tmp/mutant" "$tmp/registry.json" "$tmp/stage.json" "$scope" "$3" >"$tmp/mutant.log" 2>&1; then
   echo "accepted sampled player ground in place of NPC terrain" >&2; exit 1
  fi
  grep -m1 -F 'tile 133 tick 161 original source burst' "$tmp/mutant.log"
  echo 'PASS compiled wrong-owner terrain mutant rejected'
 fi
fi
