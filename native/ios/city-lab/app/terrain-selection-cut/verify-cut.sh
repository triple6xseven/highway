#!/bin/bash
# Host CPU test only. Inputs are exact immutable resources and a pinned
# Ashley reference. No network, renderer, production build or simulator.
set -euo pipefail
[[ $# == 4 || ( $# == 5 && $5 == --negative-controls ) ]] || { echo "usage: bash verify-cut.sh views.json TerrainRegions.bin CityPracticeAssets CityPracticeAdvancedAssetsV1 [--negative-controls]" >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);app="$here/..";city="$app/..";world="$city/world";frame="$city/frame";terrain="$frame/terrain";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 - "$1" "$2" <<'PY'
import hashlib,sys,pathlib
for arg,want in zip(sys.argv[1:],('bd46c3f1cc3d69d003474ad166d3aec017f8c3bac8ee8b9633efdec018e810e1','912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82')):
 p=pathlib.Path(arg)
 if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=want: raise ValueError('X29 source seal: '+p.name)
PY
python3 "$city/package/prepare_city_assets.py" verify "$3"
python3 "$city/package/advanced-v1/prepare_advanced_city_assets.py" verify "$4"
# Pinned, read-only qualification dependency; never vendor or edit Ashley's files.
ash=fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
test "$(git -C "$root" rev-parse "$ash:native/ios/appearance")" = 6bd93c11701b2041c759f6105c1597246fc93d60
for f in BodyKitSelection BodyLookBook ZxcAppearanceSelectionOwner; do
 git -C "$root" show "$ash:native/ios/appearance/$f.swift" >"$tmp/$f.swift"
done
git -C "$root" show "$ash:native/ios/appearance/tests/ZxcSelectionHostChecks.swift" >"$tmp/owner-test.txt"
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys
d=Path(sys.argv[1]);s=(d/'owner-test.txt').read_text();anchor='@main @MainActor enum ZxcSelectionHostChecks'
if s.count(anchor)!=1: raise ValueError('pinned Ashley host fixture changed')
(d/'StoreFixture.swift').write_text(s.split(anchor)[0])
PY
files=()
while read -r sha rel; do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
files+=("$renderer/NativeRendererMath.swift" "$frame/vehicle-pose/CityVehiclePose.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$pack/metal/NativePalmDrawContract.swift" "$city/visual-replay/CityVisualReplay.swift" "$terrain/metal/CityStockTerrainContract.swift" "$frame/composite-metal/CityCompositeAdmission.swift" "$frame/vehicle-draw/CityVehicleDrawContract.swift" "$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$frame/composite-metal/CitySharedChaseView.swift" "$frame/live-material-qualification/CityLiveClearMaterial.swift")
input="$city/../platform/input"
files+=("$city/package/CityPracticeResourceBundle.swift" "$city/package/advanced-v1/CityPracticeAdvancedResourcesV1.swift" "$app/CityPracticeFrameEvents.swift" "$app/CityPracticeInputBinding.swift" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" "$city/stage/CityPracticeStage.swift" "$app/qualified-recovery-adapter/CityQualifiedRecoveryAdapter.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift")
files+=("$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift" "$here/CutChecks.swift")
swift=${SWIFTC:-swiftc}
"$swift" --version
compile() {
 "$swift" -Onone -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
    -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
    -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_CHASE_HOST_ONLY \
    "${files[@]}" "$1" -o "$tmp/checks"
}
prod="$here/CityTerrainSelectionCut.swift";compile "$prod";"$tmp/checks" "$1" "$2" "$3" "$4"
if [[ ${5:-} == --negative-controls ]];then
 python3 - "$prod" "$tmp" <<'PY'
import pathlib,sys
s=pathlib.Path(sys.argv[1]).read_text();out=pathlib.Path(sys.argv[2])
for name,left,right in [
 ('staleCamera','r.id==latest && ',''),
 ('retireEarly','let result=try adapter.recover','latest=nil;let result=try adapter.recover'),
 ('dropOld','epoch=UUID();latest=nil;stageRun=live','old=nil;epoch=UUID();latest=nil;stageRun=live'),
 ('skipTick','r.tick==s.readout.snapshot.ticks &&','true &&'),
 ('skipLook','r.warp==s.readout.snapshot.recoveryWarp && accepts(r.look)','r.warp==s.readout.snapshot.recoveryWarp'),
 ('wrongAnchor','input.x==p.x,input.z==p.z','input.x.isFinite,p.z.isFinite')]:
 if s.count(left)!=1: raise ValueError(name)
 (out/(name+'.swift')).write_text(s.replace(left,right,1))
PY
 for name in staleCamera retireEarly dropOld skipTick wrongAnchor skipLook;do
   case "$name" in
      staleCamera) why='same-clock superseded camera refused';;
      retireEarly) why='refused Recover preserves live context and look';;
      dropOld) why='old flight keeps exact A while B is effective';;
      skipTick) why='advanced same run invalidates old tick';;
      skipLook) why='live appearance generation retires old selection without recreating simulation';;
      wrongAnchor) why='wrong origin refuses selection';;
   esac
   compile "$tmp/$name.swift"
   if "$tmp/checks" "$1" "$2" "$3" "$4" >"$tmp/result" 2>&1;then echo "unexpected green $name" >&2;exit 1;fi
   grep -Fq "$why" "$tmp/result" || { cat "$tmp/result" >&2;exit 1; }
   echo "CITY_X29_TERRAIN_CUT_NEGATIVE_PASS $name: $why"
 done
fi
