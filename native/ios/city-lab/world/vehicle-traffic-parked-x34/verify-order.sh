#!/bin/bash
# Real original source order + actual typed first material owner. Optional
# actual Apple SDK compile; no fallback to CPU as GPU evidence.
set -euo pipefail
[[ $# == 9 ]] || { echo 'source, order, parked pack, advanced physical root, raw Recover, advanced source, legacy visual root, terrain context, obstacle pack' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);world="$here/..";city="$world/..";frame="$city/frame";terrain="$frame/terrain";renderer="$city/../renderer";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
seal(){ [[ $(sha256sum "$1" | cut -d' ' -f1) == "$2" ]] || { echo "foreign source $1" >&2;exit 1; }; }
seal "$1" 0e423276cc219e2c0ce69660b169c060e0b772244326c93187ae7b41aee09964
seal "$2" 4e636b02a22ffdf21b2d3b734dbc1208a89a76d4bd15e3911fb0be9b8af25955
seal "$3" 8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2
seal "$5" 02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7
seal "$6" af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e
seal "$9" ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182
ash=fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
test "$(git -C "$root" rev-parse "$ash:native/ios/appearance")" = 6bd93c11701b2041c759f6105c1597246fc93d60
for f in BodyKitSelection BodyLookBook ZxcAppearanceSelectionOwner;do git -C "$root" show "$ash:native/ios/appearance/$f.swift" > "$tmp/$f.swift";done
git -C "$root" show "$ash:native/ios/appearance/tests/ZxcSelectionHostChecks.swift" > "$tmp/owner-test.txt"
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys
d=Path(sys.argv[1]);s=(d/'owner-test.txt').read_text();a='@main @MainActor enum ZxcSelectionHostChecks';assert s.count(a)==1;(d/'StoreFixture.swift').write_text(s.split(a)[0])
PY
files=()
while read -r sha rel;do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 seal "$root/$rel" "$sha";files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
files+=("$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift" "$renderer/NativeRendererMath.swift" "$frame/vehicle-pose/CityVehiclePose.swift" "$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$terrain/visual-context-draw/CityTerrainContextDrawPlan.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift" "$frame/advanced-look-x32/CityAdvancedClearMaterial.swift" "$here/CityParkedTrafficArchive.swift" "$here/CityParkedTrafficAuthority.swift" "$here/CityParkedTrafficPlan.swift" "$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift")
prod="$here/CityParkedTrafficOrder.swift"
flags=(-D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK)
if [[ ${HIGHWAY_PARKED_APPLE_SDK:-0} == 1 ]];then
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "${flags[@]}" "${files[@]}" "$prod" "$here/CityParkedTrafficMetal.swift"
 xcrun --sdk iphoneos metal -fno-fast-math -c "$here/CityParkedTraffic.metal" -o "$tmp/parked.air"
 echo 'X34_PARKED_APPLE_SDK_PASS actual SDK and MSL only; imported host Ashley asset-store fixture, not shipping target or GPU/device render';exit 0
fi
compile(){ "${SWIFTC:-swiftc}" -O -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "${flags[@]}" "${files[@]}" "$1" "$here/ParkedOrderChecks.swift" -o "$tmp/check"; }
if [[ ${HIGHWAY_X34_ORDER_MUTANTS:-1} != only ]];then compile "$prod";"$tmp/check" "$@";fi
if [[ ${HIGHWAY_X34_ORDER_MUTANTS:-1} != 0 ]];then
 python3 - "$prod" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2])
mutants=[('rawColorOrder','keys.sorted{$0.z==$1.z ? $0.color<$1.color:$0.z<$1.z}','keys.sorted{$0.color<$1.color}'),('normalizedDepth','let v=seed.center,z=c[0].z*v.x+c[1].z*v.y+c[2].z*v.z+c[3].z','let v=seed.center,z=(c[0].z*v.x+c[1].z*v.y+c[2].z*v.z+c[3].z)/(c[0].w*v.x+c[1].w*v.y+c[2].w*v.z+c[3].w)'),('laterSeed','c.presentationIndex==0,',''),('borrowMaterialOwner','seededMaterialOwner===materialOwner,','')]
for n,a,b in mutants:
 assert s.count(a)==1,n;(d/(n+'.swift')).write_text(s.replace(a,b))
PY
 for n in rawColorOrder normalizedDepth laterSeed borrowMaterialOwner;do
  compile "$tmp/$n.swift"
  if "$tmp/check" "$@" >"$tmp/$n.log" 2>&1;then echo "compiled mutant admitted $n" >&2;exit 1;fi
  case "$n" in rawColorOrder) pattern='actual Three opaque order';;normalizedDepth) pattern='actual homogeneous GL projected-Z key';;laterSeed) pattern='nonfirst source re-seeded';;borrowMaterialOwner) pattern='duplicate genuine material owner borrowed original seed';;esac
  grep -Fq "$pattern" "$tmp/$n.log" || { cat "$tmp/$n.log" >&2;exit 1; };echo "X34 ORDER compiled negative PASS $n"
 done
fi
