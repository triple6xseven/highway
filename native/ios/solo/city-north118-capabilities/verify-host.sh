#!/usr/bin/env bash
# Exact source inventory and independent host components. No new scope/CI.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
g=$1; gitOwner=$2; full=$3; cooked=$4; old41=$5; old48=$6; audit=$7; fullStore=$8; nullProof=$9; broadphase=${10}
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$gitOwner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin";git -C "$gitOwner" archive "$pin" src|tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
python3 -B "$here/generate.py" "$full/collision-source.json" "$cooked" "$full" "$old41" "$old48" "$audit/corridors.json" "$audit/inventory.json" "$tmp/descriptor.json"
cmp "$tmp/descriptor.json" "$here/CityNorth118Capabilities.generated.json"
python3 -B - "$g" "$fullStore" "$nullProof" "$broadphase" <<'PY'
import hashlib,pathlib,sys
g,store,proof,broad=map(pathlib.Path,sys.argv[1:]); sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
pins={g/'CityTileArchive.swift':'2b61ecd2d24bdeabde1df18f296d78f2e3f087d06377f2402ebeed34dd64af5b',
g/'CityFullHeightStore.swift':'5f246d6a7d7ef5ecaffc8d2105e885999eeb982f36bea4da544375f8ba92de78',
store:'9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812',
proof:'51f7814c6f055f3b023d26c57195133a86e70824a2cfedf56d0dd2f421f1caf7',
broad:'ec5a1ebddc3fec7326d6ac782b7b6f8697f492a14be0582ed0398d8e0543e53f'}
for p,w in pins.items():assert sha(p)==w,p
PY
flags=(-D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -D HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION -D HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION -O -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$tmp/modules")
"${SWIFTC:-swiftc}" "${flags[@]}" "$g/CityTileArchive.swift" "$g/CityFullHeightStore.swift" "$fullStore" "$nullProof" "$broadphase" "$here/CityNorth118Capabilities.swift" "$here/Checks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/descriptor.json" "$cooked" "$full" "$old41" "$old48"
node --max-old-space-size=4096 "$here/rect-source.mjs" "$tmp/pin" "$tmp/descriptor.json" "$tmp/rect-oracle"
python3 -B "$here/rect-overlay.py" "$g" "$tmp/overlay"
src=("$tmp/overlay/HostFacade.swift" "$tmp/overlay/CityContact.swift" "$tmp/overlay/CityGroundedWallResponse.swift")
for f in CityTileArchive CityFullHeightStore CityShelterLedger CityVehicleSupport PassReferenceTrig PassSuspension PassSuspensionData.generated GroundedPassSession PassSessionData.generated PassMotion PassMotionData.generated PassAssists PassAssistData.generated PassDrivetrain StockPassData.generated PassTires StockPassTireData.generated TickClock CanyonPassRoute CanyonRouteData.generated CanyonRailContact StockRailData.generated; do src+=("$g/$f.swift"); done
"${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$fullStore" "$here/CityNorth118Capabilities.swift" "$here/CityNorthRectSource.swift" "$here/RectChecks.swift" -o "$tmp/rect-check"
"$tmp/rect-check" "$tmp/descriptor.json" "$cooked" "$full" "$old48" "$tmp/rect-oracle"
