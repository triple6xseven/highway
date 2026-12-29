#!/bin/bash
# Prospective source composition host test only. Inputs are exact resources and a pinned
# Ashley reference. No network, renderer, production build or simulator.
set -euo pipefail
[[ $# == 4 || ( $# == 5 && $5 == --negative-controls ) ]] || { echo "usage: bash verify-cut.sh source.json CityPracticeAssets CityPracticeAdvancedAssetsV1 CityTerrainVisualContextV1 [--negative-controls]" >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);app="$here/..";city="$app/..";world="$city/world";frame="$city/frame";terrain="$frame/terrain";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 - "$1" <<'PY2'
import hashlib,sys,pathlib
p=pathlib.Path(sys.argv[1])
if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!='6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33': raise ValueError('X30 source seal')
PY2
python3 "$city/package/prepare_city_assets.py" verify "$2"
python3 "$city/package/advanced-v1/prepare_advanced_city_assets.py" verify "$3"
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
traffic="${FULL_TRAFFIC_SOURCE:-$world/vehicle-traffic-composed-metal/CityTrafficFullContextAuthority.swift}"
files+=("$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-street-visual-qualification/CityStreetVisualQualification.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$traffic" "$world/vehicle-traffic-material-metal/CityTrafficMaterial.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift")
files+=("$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift" "$here/LogicalFrameChecks.swift")
swift=${SWIFTC:-swiftc}
"$swift" --version
compile() {
 "$swift" -Onone -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
    -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
    -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_CHASE_HOST_ONLY \
    "${files[@]}" "$1" -o "$tmp/checks"
}
prod="$here/CityLogicalFrameAdmission.swift";compile "$prod";"$tmp/checks" "$1" "$2" "$3" "$4"
if [[ ${5:-} == --negative-controls ]];then
 python3 - "$prod" "$tmp" <<'PY2'
import pathlib,sys
s=pathlib.Path(sys.argv[1]).read_text();out=pathlib.Path(sys.argv[2])
for name,left,right in [
 ('staleCamera','c.id==latest &&','true &&'),
 ('loseOld','epoch=UUID();latest=nil;consumed=nil;issued=nil','pendingForHost=nil;epoch=UUID();latest=nil;consumed=nil;issued=nil'),
 ('preemptCut','try checkedRun(captured);let committed=try session.recover','try checkedRun(captured);cut();let committed=try session.recover'),
 ('reentrant','guard !busy,live(request) else','guard live(request) else'),
 ('skipTraffic','traffic.matchesCurrent(f.traffic,run:f.trafficRun,query:f.traffic.query),','true,'),
 ('skipLook','c.warp==session.snapshot.recoveryWarp&&accepts(c.look)','c.warp==session.snapshot.recoveryWarp'),
]:
 if s.count(left)!=1: raise ValueError(name)
 (out/(name+'.swift')).write_text(s.replace(left,right,1))
PY2
 for name in staleCamera loseOld preemptCut reentrant skipTraffic skipLook;do
   case "$name" in
      staleCamera) why='superseded same-clock camera refused';;
      loseOld) why='old flight retains A independently of B';;
      preemptCut) why='foreign recovery leaves current source packet';;
      reentrant) why='nested physical mutation succeeded';;
      skipTraffic) why='replaced traffic layer invalidates whole packet';;
      skipLook) why='appearance change retires whole packet';;
   esac
   compile "$tmp/$name.swift"
   if "$tmp/checks" "$1" "$2" "$3" "$4" >"$tmp/result" 2>&1;then echo "unexpected green $name" >&2;exit 1;fi
   grep -Fq "$why" "$tmp/result" || { cat "$tmp/result" >&2;exit 1; }
   echo "CITY_X30_LOGICAL_NEGATIVE_PASS $name: $why"
 done
fi
