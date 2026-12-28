#!/bin/sh
# Portable actual source geometry and bounded Foundation host proof only.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
pack="$here/..";world="$pack/../../world"
mode=${1:-host};case "$mode" in host|--negative-controls|--ios-sdk) ;; *) echo 'Usage: verify-tower-pack.sh [--negative-controls|--ios-sdk]' >&2;exit 2;;esac
ulimit -c 0 || true
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$pack/export-towers.mjs" --check "$tmp/oracle.json"
compile() {
    out=$1;source=$2
    swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TOWER_PACK_HOST_ONLY \
      "$world/CityTileArchive.swift" "$source" "$here/CityTowerPackChecks.swift" -o "$out"
}
run() { "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$pack" "$tmp/oracle.json"; }
compile "$tmp/checks" "$pack/CityTowerPack.swift"
run "$tmp/checks"
if [ "$mode" = --negative-controls ];then
    # Temporary mutant: nearest image from collider instead of ORIGINAL
    # owner tile center. Same source receipt must disprove it at a seam.
    sed 's/playerX-t.ownerCenter\[0\]/playerX-t.collider.x/;s/playerZ-t.ownerCenter\[1\]/playerZ-t.collider.z/' "$pack/CityTowerPack.swift" > "$tmp/centroid.swift"
    ! cmp -s "$pack/CityTowerPack.swift" "$tmp/centroid.swift"
    compile "$tmp/mutant" "$tmp/centroid.swift"
    if run "$tmp/mutant" > "$tmp/mutant.log" 2>&1;then echo 'wrong centroid unexpectedly passed' >&2;exit 1;fi
    grep -F 'original owner tile periodic translation' "$tmp/mutant.log"
    echo 'CITY_TOWER_OWNER_CENTROID_MUTANT_REJECTED'
elif [ "$mode" = --ios-sdk ];then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "$world/CityTileArchive.swift" "$pack/CityTowerPack.swift"
    echo 'CITY_TOWER_IPHONEOS_SDK_TYPECHECK_PASS no shader/Metal/device runtime claim'
fi
