#!/bin/bash
# CPU/source qualification only; no GPU, Stage or network. A separate actual
# Apple SDK / composed offscreen/device gate owns the generated Metal seam.
set -euo pipefail
[[ $# == 6 ]] || { echo 'provide exact physical tape, advanced source tape, advanced registry/tile root, legacy visual assets root, terrain context root, obstacle pack' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);frame="$here/..";city="$frame/..";world="$city/world";terrain="$frame/terrain";renderer="$city/../renderer";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT; ulimit -c 0 || true
seal(){ [[ $(sha256sum "$1" | cut -d' ' -f1) == "$2" ]] || { echo "foreign witness: $1" >&2;exit 1; }; }
seal "$1" 02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7
seal "$2" af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e
seal "$6" ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182
ash=fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
test "$(git -C "$root" rev-parse "$ash:native/ios/appearance")" = 6bd93c11701b2041c759f6105c1597246fc93d60
for f in BodyKitSelection BodyLookBook ZxcAppearanceSelectionOwner;do git -C "$root" show "$ash:native/ios/appearance/$f.swift" > "$tmp/$f.swift";done
git -C "$root" show "$ash:native/ios/appearance/tests/ZxcSelectionHostChecks.swift" > "$tmp/owner-test.txt"
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys
out=Path(sys.argv[1]);s=(out/'owner-test.txt').read_text();anchor='@main @MainActor enum ZxcSelectionHostChecks';assert s.count(anchor)==1;(out/'StoreFixture.swift').write_text(s.split(anchor)[0])
PY
python3 "$here/make-player-overlays.py" "$tmp/generated"
# Exact prospective output (no tracked old source edits). Independently
# ensure all original material math is unchanged except the two GL z transforms
# and names. Distinct entrypoints refuse a legacy pipeline for advanced.
seal "$tmp/generated/CityVehicleDrawContract.swift" c85f81925f8d753b5f4afa86ee610ec9aefa21a3259ba50831e74c94d419d86c
seal "$tmp/generated/NativeCityVehicleDraw.swift" a4d3525d60a7d4d21660487cf26647ae7f0c1866e9ab9894051b4350e5a3fb0b
seal "$tmp/generated/ZxcAdvancedPlayer.metal" a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81
python3 - "$tmp/generated" "$renderer/materials/ZxcMaterialShaders.metal" <<'PY'
from pathlib import Path
import sys
new=Path(sys.argv[1]);s=(new/'ZxcAdvancedPlayer.metal').read_text();line='    out.position.z = 0.5f * (out.position.z + out.position.w);\n';assert s.count(line)==2
s=s.replace(line,'');
for name in ('OpaqueVertex','OpaqueFragment','OpticalVertex','OpticalFragment'):
    assert s.count('zxcAdvanced'+name)==1;s=s.replace('zxcAdvanced'+name,'zxcMaterial'+name)
assert s==Path(sys.argv[2]).read_text(),'unreviewed material equation changed'
print('X33 shader-source exact original native material math; two shared GL-depth transforms (not GPU parity)')
PY
files=()
while read -r sha rel;do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 seal "$root/$rel" "$sha";files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
files+=("$renderer/NativeRendererMath.swift" "$frame/vehicle-pose/CityVehiclePose.swift" "$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift" "$frame/advanced-look-x32/CityAdvancedClearMaterial.swift" "$renderer/assets/contract/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$renderer/assets/contract/palm-pack/NativePalmPack.swift" "$renderer/assets/contract/palm-pack/NativePalmInstance.swift" "$renderer/assets/contract/palm-pack/metal/NativePalmDrawContract.swift" "$city/visual-replay/CityVisualReplay.swift" "$frame/composite-metal/CityCompositeAdmission.swift" "$frame/composite-metal/CitySharedChaseView.swift" "$frame/live-material-qualification/CityLiveClearMaterial.swift" "$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift" "$here/PlayerDrawChecks.swift")
compile(){ "${SWIFTC:-swiftc}" -O -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK -D HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 "${files[@]}" "$1" "$2" -o "$tmp/check"; }
set -- "$@" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json"
contract="$tmp/generated/CityVehicleDrawContract.swift";plan="$here/CityAdvancedPlayerDrawPlan.swift"
if [[ ${HIGHWAY_X33_PLAYER_MUTANTS:-1} != only ]];then compile "$contract" "$plan";"$tmp/check" "$@";fi
if [[ ${HIGHWAY_X33_PLAYER_MUTANTS:-1} != 0 ]];then
 python3 - "$contract" "$plan" "$tmp" <<'PY'
from pathlib import Path
import sys
p=Path(sys.argv[1]);plan=Path(sys.argv[2]);d=Path(sys.argv[3]);s=p.read_text();q=plan.read_text()
mutants=[('prematureMetalClip',s,'let p=c.view.glClip','let p=c.view.glClip.map{ SIMD4($0.x,$0.y,($0.z+$0.w)*0.5,$0.w) }'),('wrongAxle',s,'model:frame.frontLeft','model:frame.frontRight'),('staleSource',q,'return result==true','return true'),('groupedOptics',s,'[0..<1968,2736..<3564,1968..<2736,3564..<4392]','[0..<4392]')]
for name,source,a,b in mutants:
    assert source.count(a)==1,name;(d/(name+'.swift')).write_text(source.replace(a,b,1))
PY
 for n in prematureMetalClip wrongAxle staleSource groupedOptics; do
   if [[ "$n" == staleSource ]];then compile "$contract" "$tmp/$n.swift";else compile "$tmp/$n.swift" "$plan";fi
   if "$tmp/check" "$@" >"$tmp/$n.log" 2>&1;then echo "compiled mutant admitted $n" >&2;exit 1;fi
   case "$n" in prematureMetalClip) pattern='original GL clip not preconverted';;wrongAxle) pattern='source player body/wheel/optics matrix mismatch';;staleSource) pattern='superseded actual camera plan accepted';;groupedOptics) pattern='exact original optical triangle order after omitted halo0';;esac
   grep -Fq "$pattern" "$tmp/$n.log" || { cat "$tmp/$n.log" >&2;exit 1; };echo "X33 compiled negative PASS $n"
 done
fi
