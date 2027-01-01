#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g=$(realpath "${1:?actual graph3}");proj=$(realpath "${2:?actual frozen projections}");work=$(realpath "${3:?work}");mkdir -p "$work/tmp";export TMPDIR="$work/tmp"
flags=(HIGHWAY_CITY_STAGE_HOST_ONLY HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_137_SCOPE_QUALIFICATION HIGHWAY_CITY_EXPANDED_137_SHAPED_CONTACT_QUALIFICATION HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION)
args=();for f in "${flags[@]}";do args+=(-D "$f");done
src=("$proj/graph/CityWallSourceProjection.swift" "$proj/graph/PassMotionProfileSourceProjection.swift")
for f in CityTileArchive CityFullHeightStore CityFullCollisionStore CitySourceCollisionResidency CityCollisionSourceProjection CityContact CityShelterLedger CityStreetResponse CityVehicleSupport PassMotionData.generated PassReferenceTrig;do src+=("$g/$f.swift");done
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${args[@]}" "${src[@]}" "$proj/ArchiveReceiptProjection.swift" "$proj/CityShelterSourceProjection.swift" "$here/Geometry137Checks.swift" -o "$work/check"
