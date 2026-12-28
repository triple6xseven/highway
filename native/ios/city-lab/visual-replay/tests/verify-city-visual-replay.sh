#!/bin/sh
# Portable partial City frame oracle + admission proof. No app or Metal run.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
replay="$here/..";city="$replay/..";frame="$city/frame";world="$city/world"
contract="$city/../renderer/assets/contract";pack="$contract/palm-pack";metal="$pack/metal"
terrain="$frame/terrain";tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
mode=${1:-host}
case "$mode" in host|--negative-controls|--ios-sdk) ;; *) echo 'Usage: verify-city-visual-replay.sh [--negative-controls|--ios-sdk]' >&2; exit 2;; esac
ulimit -c 0 || true
node "$here/replay-source-oracle.mjs" "$tmp/oracle.json"
node "$frame/tests/palm-source-witness.mjs" --check
node "$terrain/tests/source-terrain.mjs" --check "$tmp/terrain-oracle.json"
mkdir -p "$tmp/package/city/foliage"
cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
set -- "$world/CityTileArchive.swift" "$contract/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift"
# Expected red control: previous intact-only frame must fail source hide.
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
    "$@" "$here/LegacyHitControl.swift" -o "$tmp/legacy"
set +e
"$tmp/legacy" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/oracle.json" >"$tmp/legacy.log" 2>&1
legacy_status=$?
set -e
cat "$tmp/legacy.log"
test "$legacy_status" = 17
grep -q '^CITY_REPLAY_LEGACY_RED intact-only frame' "$tmp/legacy.log"
set -- "$@" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$metal/NativePalmDrawContract.swift"
compile() {
    out=$1;source=$2;shift 2
    swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
      "$@" "$source" "$here/CityVisualReplayChecks.swift" -o "$out"
}
run() {
    "$1" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" "$contract/catalog.v1.json" \
      "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$tmp/oracle.json"
}
compile "$tmp/checks" "$replay/CityVisualReplay.swift" "$@"
run "$tmp/checks"
if [ "$mode" = --negative-controls ]; then
    # Mutations only in temporary sources, never in the checked-in lane.
    # The same authentic oracle must refute intact-only transforms and
    # stale-plan submission, not simply exercise an if statement.
    check_mutant() {
        name=$1;pattern=$2;label=$3;shift 3
        sed "$pattern" "$replay/CityVisualReplay.swift" >"$tmp/$name.swift"
        ! cmp -s "$replay/CityVisualReplay.swift" "$tmp/$name.swift"
        compile "$tmp/$name" "$tmp/$name.swift" "$@"
        if run "$tmp/$name" >"$tmp/$name.log" 2>&1; then
            echo "mutation $name unexpectedly passed" >&2; exit 1
        fi
        grep -Fq "$label" "$tmp/$name.log"
        echo "CITY_VISUAL_REPLAY_MUTANT_REJECTED $name: $label"
        # Failure paths may exit before test cleanup.
        cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
    }
    check_mutant intactOnly 's/hit:sample.hits\[row.id\]/hit:nil/' 'actual source model hit-0.45' "$@"
    check_mutant noLease 's/return try binding.withAcceptedFrame(plan.frame){_ in try body(plan.draws,palm,terrain)}/return try body(plan.draws,palm,terrain)/' 'stale world revision refuses before invalid sample' "$@"
    check_mutant noTerrainPin 's/guard t==qualifiedTerrain else/guard true else/' 'unexpected admission: self-rehashed changed terrain shader provenance' "$@"
elif [ "$mode" = --ios-sdk ]; then
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" \
      "$@" "$replay/CityVisualReplay.swift" "$metal/NativePalmMetal.swift"
    echo 'CITY_VISUAL_REPLAY_IOS_SDK_TYPECHECK_PASS no actual GPU or app submission'
fi
