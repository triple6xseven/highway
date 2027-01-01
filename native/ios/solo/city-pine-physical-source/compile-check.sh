#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); graph=$(realpath "${1:?exact frozen 134 graph}"); work=$(realpath "${2:?created work}"); mkdir -p "$work/tmp"; export TMPDIR="$work/tmp"
flags=(HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_PINE_SOURCE_RESPONSE_QUALIFICATION HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION)
args=(); for f in "${flags[@]}"; do args+=(-D "$f"); done
paths=();for name in CityStreetResponse CityWallSourceProjection PassMotionProfileSourceProjection;do paths+=("$work/graph/$name.swift");done
for name in CityTileArchive CityFullHeightStore CityFullCollisionStore CitySourceCollisionResidency CityCollisionSourceProjection CityContact CityShelterLedger CityVehicleSupport PassMotionData.generated PassReferenceTrig;do paths+=("$graph/$name.swift");done
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${args[@]}" "${paths[@]}" "$here/ArchiveReceiptProjection.swift" "$here/CityShelterSourceProjection.swift" "$here/PineResponseChecks.swift" -o "$work/check"
