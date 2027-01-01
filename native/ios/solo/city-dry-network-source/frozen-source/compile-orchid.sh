#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$(realpath "${1:?exact frozen 134 graph}"); projection=$(realpath "${2:?exact prior source-only dependency projections}");work=$(realpath "${3:?created work}"); mkdir -p "$work/tmp";export TMPDIR="$work/tmp"
python3 - "$graph" "$projection" <<'PYCODE'
import sys,json,hashlib
from pathlib import Path
g,p=map(Path,sys.argv[1:]); sha=lambda b:hashlib.sha256(b).hexdigest()
files={v.name:sha(v.read_bytes())for v in g.iterdir()}
assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
for name,pin in {'ArchiveReceiptProjection.swift':'09f510238da4b5f2f4bc08b2c15d57a804d2809868ce504250d44f269065b3ba','CityShelterSourceProjection.swift':'10c54a88c290f2daff69d9fb8d5438903573c75be86707da9c960e514b24dca5','graph/CityWallSourceProjection.swift':'968b3159e49f4ebda5c44907e8759d0673fcdacc01df93cabfa7f6c92c4fd840','graph/PassMotionProfileSourceProjection.swift':'9073663241072f6cc67381c21ee1c7a692af896c04954518d25e067fdb332673'}.items():assert sha((p/name).read_bytes())==pin,name
PYCODE
flags=(HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_ORCHID_SOURCE_QUALIFICATION HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION)
args=();for f in "${flags[@]}";do args+=(-D "$f");done
# Use actual current private camera primitive unmodified, plus test-only
# extension once in the same disposable source file. Do not copy its math.
[[ $(sha256sum "$graph/CityAdvancedChaseWorld.swift" | cut -d' ' -f1) == 02ab96a406cc13ba22b0ecd984e9f3610588262e2ee03e2ece8f18fea4611b86 ]]
cat "$graph/CityAdvancedChaseWorld.swift" "$here/CityAdvancedChaseWorldSourceExtension.swift.txt" > "$work/CityAdvancedChaseWorld.host.swift"
paths=("$work/CityAdvancedChaseWorld.host.swift" "$graph/CityChaseWorld.swift" "$graph/CityTerrainVisualSelection.swift" "$graph/CityTerrainVisualResource.swift");for n in CityWallSourceProjection PassMotionProfileSourceProjection;do paths+=("$projection/graph/$n.swift");done
for n in CityTileArchive CityFullHeightStore CityFullCollisionStore CitySourceCollisionResidency CityCollisionSourceProjection CityContact CityShelterLedger CityStreetResponse CityVehicleSupport PassMotionData.generated PassReferenceTrig;do paths+=("$graph/$n.swift");done
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${args[@]}" "${paths[@]}" "$projection/ArchiveReceiptProjection.swift" "$projection/CityShelterSourceProjection.swift" "$here/CityOrchidSourceKernel.swift" "$here/OrchidChecks.swift" -o "$work/check"
