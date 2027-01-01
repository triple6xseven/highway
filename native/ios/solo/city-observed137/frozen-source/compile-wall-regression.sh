#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g=$(realpath "${1:?actual final graph}");proj=$(realpath "${2:?actual frozen projections}");work=$(realpath "${3:?work}");mkdir -p "$work/tmp";export TMPDIR="$work/tmp"
# Reuse exact original stock generated profiles and actual declaration-only
# projections from prior verified source response. Do not copy wall math.
flags=(HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_137_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_137_SHAPED_CONTACT_QUALIFICATION HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION)
args=();for f in "${flags[@]}";do args+=(-D "$f");done
src=("$proj/graph/PassMotionProfileSourceProjection.swift")
python3 - "$g" "$work" <<'PY'
import sys
from pathlib import Path
g,o=map(Path,sys.argv[1:])
for name,marker in [('PassSuspension.swift','struct PassSuspensionProfile'),('GroundedPassSession.swift','struct PassSessionProfile')]:
 text=(g/name).read_text();i=text.index(marker);j=text.index('{',i);level=1;k=j+1
 while level:
  level+=(text[k]=='{')-(text[k]=='}');k+=1
 (o/(name.replace('.swift','ProfileProjection.swift'))).write_text('import Foundation\n'+text[i:k]+'\n')
PY
src+=("$work/PassSuspensionProfileProjection.swift" "$work/GroundedPassSessionProfileProjection.swift")
for f in CityTileArchive CityFullHeightStore CityFullCollisionStore CitySourceCollisionResidency CityCollisionSourceProjection CityContact CityShelterLedger CityStreetResponse CityVehicleSupport CityGroundedWallResponse PassMotionData.generated PassReferenceTrig PassSuspensionData.generated PassSessionData.generated;do src+=("$g/$f.swift");done
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${args[@]}" "${src[@]}" "$proj/ArchiveReceiptProjection.swift" "$proj/CityShelterSourceProjection.swift" "$here/Regression137Wall.swift" -o "$work/check"
