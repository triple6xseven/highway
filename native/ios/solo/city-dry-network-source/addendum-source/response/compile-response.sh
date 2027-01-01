#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "${1:?exact 134 graph}"); work=$(realpath "${2:?created work}");mkdir -p "$work/tmp";export TMPDIR="$work/tmp";parent="$here/..";proj="$parent/projections"
python3 - "$graph" <<'PYCODE'
import sys,json,hashlib
from pathlib import Path
g=Path(sys.argv[1]);sha=lambda b:hashlib.sha256(b).hexdigest();files={v.name:sha(v.read_bytes())for v in g.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
PYCODE
python3 "$here/overlay-wall.py" "$graph" "$work/overlay"
cat "$graph/CityAdvancedChaseWorld.swift" "$parent/CityAdvancedChaseWorldSourceExtension.swift.txt" > "$work/CityAdvancedChaseWorld.host.swift"
flags=(HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_ORCHID_SOURCE_QUALIFICATION HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION)
args=();for f in "${flags[@]}";do args+=(-D "$f");done
src=("$work/CityAdvancedChaseWorld.host.swift" "$graph/CityChaseWorld.swift" "$graph/CityTerrainVisualSelection.swift" "$graph/CityTerrainVisualResource.swift" "$work/overlay/CityGroundedWallResponse.swift" "$work/overlay/PassSuspensionProfileProjection.swift" "$work/overlay/GroundedPassSessionProfileProjection.swift" "$proj/graph/PassMotionProfileSourceProjection.swift")
for f in CityTileArchive CityFullHeightStore CityFullCollisionStore CitySourceCollisionResidency CityCollisionSourceProjection CityContact CityShelterLedger CityStreetResponse CityVehicleSupport PassMotionData.generated PassReferenceTrig PassSuspensionData.generated PassSessionData.generated;do src+=("$graph/$f.swift");done
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${args[@]}" "${src[@]}" "$proj/ArchiveReceiptProjection.swift" "$proj/CityShelterSourceProjection.swift" "$parent/CityOrchidSourceKernel.swift" "$here/ResponseChecks.swift" -o "$work/check"
