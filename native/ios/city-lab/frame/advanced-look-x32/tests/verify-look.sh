#!/bin/bash
# Actual original-source host test, not Stage/app/Metal. No network here.
set -euo pipefail
[[ $# == 7 ]] || { echo 'provide original physical tape, advanced source tape, material oracle, legacy root, advanced root, terrain context root, obstacle pack' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);frame="$here/../..";city="$frame/..";world="$city/world";terrain="$frame/terrain";renderer="$city/../renderer";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT; ulimit -c 0 || true
ash=fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
test "$(git -C "$root" rev-parse "$ash:native/ios/appearance")" = 6bd93c11701b2041c759f6105c1597246fc93d60
for f in BodyKitSelection BodyLookBook ZxcAppearanceSelectionOwner;do git -C "$root" show "$ash:native/ios/appearance/$f.swift" > "$tmp/$f.swift";done
git -C "$root" show "$ash:native/ios/appearance/tests/ZxcSelectionHostChecks.swift" > "$tmp/owner-test.txt"
python3 - "$tmp" "$here" <<'PY'
from pathlib import Path
import sys,hashlib
out=Path(sys.argv[1]);here=Path(sys.argv[2]);s=(out/'owner-test.txt').read_text();anchor='@main @MainActor enum ZxcSelectionHostChecks';assert s.count(anchor)==1;(out/'StoreFixture.swift').write_text(s.split(anchor)[0])
legacy=here.parent.parent/'live-material-qualification/CityLiveClearMaterial.swift';raw=legacy.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='70191b29eafedbce3fde62a6551eb9115df414c7c8bbc0d0a2c3b97e709798e0','original scalar source changed; qualify one shared core explicitly'
s=raw.decode();s=s[s.index('private enum CityLiveClearPalette'):s.index('\n/// One presentation-only owner')].replace('CityLiveClearPalette','CityAdvancedClearPalette').replace('CityLiveClearMaterialError.unsupportedRegion','CityAdvancedClearMaterialError.unsupportedRegion').replace('CityLiveClearMaterialError.unsupportedMaterial','CityAdvancedClearMaterialError.unsupportedMaterial')
new=(here.parent/'CityAdvancedClearMaterial.swift').read_text();actual=new[new.index('private enum CityAdvancedClearPalette'):new.index('\n// END EXACT LEGACY SCALAR')]
assert actual==s,'legacy private scalar altered in candidate'
PY
files=()
while read -r sha rel;do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 [[ $(sha256sum "$root/$rel" | cut -d' ' -f1) == "$sha" ]] || { echo "foreign original native source $rel" >&2;exit 1; };files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
pose=${HIGHWAY_X32_POSE_SOURCE:-"$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift"};chase=${HIGHWAY_X32_CHASE_DIR:-"$frame/advanced-chase-world-x32"}
files+=("$renderer/NativeRendererMath.swift" "$frame/vehicle-pose/CityVehiclePose.swift" "$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$pose" "$chase/CityAdvancedChaseWorld.swift" "$chase/CityAdvancedChaseCamera.swift")
files+=("$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift" "$here/AdvancedMaterialChecks.swift")
compile(){ "${SWIFTC:-swiftc}" -Onone -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK "${files[@]}" "$1" -o "$tmp/check"; }
prod="$here/../CityAdvancedClearMaterial.swift"
if [[ ${HIGHWAY_X32_LOOK_MUTANTS:-1} != only ]];then compile "$prod";"$tmp/check" "$@";fi
if [[ ${HIGHWAY_X32_LOOK_MUTANTS:-1} != 0 ]];then
 python3 - "$prod" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();d=Path(sys.argv[2]);mutants={'ignoreLook':('requested.owner==owner,let stable=current,stable.id==requested.id,acceptsLook(stable.look)','requested.owner==owner,let stable=current,stable.id==requested.id'),'wrongClock':('next=clock+dt','next=clock+dt*0.5'),'resetClock':('current=nil}\n    func retire()','current=nil;clock=0}\n    func retire()')}
# ignoreLook would still be refused by the actual Ashley nested gate. Test
# a true stock-lane predicate removal instead (exact real A/B/A fixture).
mutants['ignoreLook']=('guard let look=appearance.capture(),stock(look)','guard let look=appearance.capture()')
mutants['skipIndex']=('guard accepted.sourceContinuity==initialContinuity,\n                  lastIndex.map({$0<UInt64.max && accepted.presentationIndex==$0+1}) ?? (accepted.presentationIndex==0 && dt==0),','guard true,')
for name,(a,b) in mutants.items():
 assert s.count(a)==1,name;(d/(name+'.swift')).write_text(s.replace(a,b,1))
PY
 for n in wrongClock resetClock ignoreLook skipIndex; do
   compile "$tmp/$n.swift"
   if "$tmp/check" "$@" >"$tmp/$n.log" 2>&1;then echo "compiled mutant admitted $n" >&2;exit 1;fi
   case "$n" in ignoreLook) pattern='unqualified effective kit accepted';;wrongClock) pattern='same source view/clock/appearance';;resetClock) pattern='Recover reset material visual clock';;skipIndex) pattern='wrong quality source interval cannot be skipped accepted';;esac
   grep -Fq "$pattern" "$tmp/$n.log" || { cat "$tmp/$n.log" >&2;exit 1; };echo "X32 compiled negative PASS $n"
 done
fi
