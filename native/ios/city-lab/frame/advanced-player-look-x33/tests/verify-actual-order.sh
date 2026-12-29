#!/bin/bash
# Real original full 9686-tick City session/advanced source replay plus
# first-lamp damage and current/stale/foreign Ashley source order gate.
set -euo pipefail
[[ $# == 10 ]] || { echo 'physical, advanced-source, material, legacy root, advanced root, terrain context, obstacles, order oracle, street oracle, actual shared-pass Swift' >&2;exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);frame="$here/../..";city="$frame/..";world="$city/world";terrain="$frame/terrain";renderer="$city/../renderer";root=$(cd "$city/../../.."&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
[[ $(sha256sum "$2"|cut -d' ' -f1) == af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e ]]
[[ $(sha256sum "$3"|cut -d' ' -f1) == f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c ]]
[[ $(sha256sum "$8"|cut -d' ' -f1) == 0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1 ]]
[[ $(sha256sum "$9"|cut -d' ' -f1) == 879a6eadbd24e36e6e83026a15ed5e069abebe9c31fd9e6659c3827a8617aada ]]
ash=fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
test "$(git -C "$root" rev-parse "$ash:native/ios/appearance")" = 6bd93c11701b2041c759f6105c1597246fc93d60
for f in BodyKitSelection BodyLookBook ZxcAppearanceSelectionOwner;do git -C "$root" show "$ash:native/ios/appearance/$f.swift" > "$tmp/$f.swift";done
git -C "$root" show "$ash:native/ios/appearance/tests/ZxcSelectionHostChecks.swift" > "$tmp/owner-test.txt"
python3 - "$tmp" <<'PY'
from pathlib import Path
import sys
out=Path(sys.argv[1]);s=(out/'owner-test.txt').read_text();anchor='@main @MainActor enum ZxcSelectionHostChecks';assert s.count(anchor)==1;(out/'StoreFixture.swift').write_text(s.split(anchor)[0])
PY
python3 "$here/extend-actual-material.py" "$frame/advanced-look-x32/tests/AdvancedMaterialChecks.swift" "$tmp/ActualOrderChecks.swift"
files=()
while read -r sha rel;do
 [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
 [[ $(sha256sum "$root/$rel" | cut -d' ' -f1) == "$sha" ]] || { echo "foreign original native source $rel" >&2;exit 1; };files+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#files[@]} == 32 ]]
files+=("$renderer/NativeRendererMath.swift" "$frame/vehicle-pose/CityVehiclePose.swift" "$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$terrain/CityTerrainPack.swift" "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift" "$frame/advanced-look-x32/CityAdvancedClearMaterial.swift")
files+=("$tmp/BodyKitSelection.swift" "$tmp/BodyLookBook.swift" "$tmp/ZxcAppearanceSelectionOwner.swift" "$tmp/StoreFixture.swift" "$tmp/ActualOrderChecks.swift" "$here/../CityX33TransparentOrder.swift" "${10}")
"${SWIFTC:-swiftc}" -Onone -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK -D HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY "${files[@]}" -o "$tmp/check"
"$tmp/check" "${@:1:9}"
