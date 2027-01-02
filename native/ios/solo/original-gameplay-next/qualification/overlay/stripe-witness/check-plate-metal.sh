#!/usr/bin/env bash
# Execute inside the EXISTING aggregate Apple qualification job. No independent
# release, no IPA, no synthetic UIKit presentation or physical FPS claim.
set -euo pipefail
L=$(cd "$(dirname "$0")"&&pwd); D=${1:?exact aggregate Swift dir}; pack=${2:?actual staged ZxcAppearanceStockV1 folder}; fleet=${3:?actual staged FleetStockV1 folder}; baseline=${4:?pinned original Player.metal source}; stripe=${5:?pinned original stripe source}; stripeCheck=${6:?existing stripe offscreen test source}; out=${7:?fresh output directory}
test "$(uname -s)" = Darwin;mkdir "$out"
plate="$L/../metal/ZxcOriginalPlate.metal"
sha() { shasum -a 256 "$1" | awk '{print $1}'; }
test "$(sha "$baseline")" = a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81
test "$(sha "$stripe")" = 5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1
test "$(sha "$plate")" = cc78581552176d76fb785342de32b2304728489e9c07ce2b35054bf2953099ef
test "$(sha "$pack/catalog.json")" = ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81
test "$(sha "$pack/vehicles/zxc-mobile/geometry.json")" = 3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca
test "$(sha "$pack/vehicles/zxc-mobile/materials.json")" = 26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd
test "$(sha "$fleet/fleet.json")" = c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8
test "$(sha "$fleet/plate-alpha.bin")" = 9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2
test "$(sha "$fleet/meshes/27824bcddf19af1c276202f9876340d43646c95765d52018ead4a6f4dec65d40.bin")" = 27824bcddf19af1c276202f9876340d43646c95765d52018ead4a6f4dec65d40
cp "$baseline" "$out/ZxcAdvancedPlayer.metal";cp "$stripe" "$out/ZxcOriginalStripe.metal";cp "$plate" "$out/ZxcOriginalPlate.metal"
for sdk in iphoneos macosx;do
 if [[ "$sdk" == iphoneos ]];then min=-mios-version-min=16.0;else min=-mmacosx-version-min=13.0;fi
 for part in ZxcAdvancedPlayer ZxcOriginalStripe ZxcOriginalPlate;do xcrun --sdk "$sdk" metal -std=metal3.0 "$min" -fno-fast-math -c "$out/$part.metal" -o "$out/$sdk-$part.air";done
 xcrun --sdk "$sdk" metallib "$out/$sdk-ZxcAdvancedPlayer.air" "$out/$sdk-ZxcOriginalStripe.air" "$out/$sdk-ZxcOriginalPlate.air" -o "$out/$sdk-Player.metallib"
 echo "ORIGINAL_PLATE_REAL_METALLIB_BUILT $sdk $(sha "$out/$sdk-Player.metallib")"
done
N=(NativeAssetCatalog ZxcMaterialResource ZxcMaterialMetal BodyKitSelection BodyLookBook ZxcBodyAssetBinding ZxcAccessoryNativePack ZxcAccessoryMetal ZxcAccessoryKitStore ZxcAppearanceSelectionOwner ZxcCityOpaqueKit NativeVehicleFinish NativeOriginalStripe NativeOriginalPlate OriginalZxcPlateGeometry.generated OriginalZxcPlateMetal LegacyFleetParameters LegacyFleetMetal FleetStockResources FleetStockMetal NativeGarageKitStore NativeGarageEditSession)
files=();for x in "${N[@]}";do files+=("$D/$x.swift");done
flags=(-D HIGHWAY_NATIVE_ORIGINAL_GARAGE_STRIPE -D HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE)
compile() { xcrun --sdk macosx swiftc -sdk "$(xcrun --sdk macosx --show-sdk-path)" -O -swift-version 5 -parse-as-library "${flags[@]}" "${files[@]}" "$1" -o "$2"; }
# Keep the already existing real stripe regression on this same actual
# product library. Its old expected inventory is adjusted only by the two
# new authenticated plate entry names; no test thresholds or pixels altered.
python3 - "$stripeCheck" "$out/OriginalStripeMetalChecks.swift" <<'PY'
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_text()
old='"zxcOriginalStripeVertex","zxcOriginalStripeFragment"])'
new='"zxcOriginalStripeVertex","zxcOriginalStripeFragment","zxcOriginalPlateVertex","zxcOriginalPlateFragment"])'
assert a.count(old)==1 and a.count('exactPlayerEntryInventory=6')==1
Path(sys.argv[2]).write_text(a.replace(old,new).replace('exactPlayerEntryInventory=6','exactPlayerEntryInventory=8'))
PY
compile "$out/OriginalStripeMetalChecks.swift" "$out/stripe-metal-check"
"$out/stripe-metal-check" "$pack" "$out/macosx-Player.metallib" "$out/ZxcOriginalStripe.metal"
compile "$L/gate/OriginalPlateMetalChecks.swift" "$out/plate-metal-check"
"$out/plate-metal-check" "$pack" "$fleet" "$out/macosx-Player.metallib"
# Existing aggregate SDK/link must pass before packaging this exact library.
# Extend the existing aggregate receipt to all actual legacy fleet bodies,
# same original combined preview group, no duplicate product renderer.
legacy=${8:?pinned existing LegacyFleetStock.metal}; lamp=${9:?pinned existing FleetStockLamp.metal}
test "$(sha "$legacy")" = 22520f879db40b9f6a50b54a8d3b37644c0face7d04a0053dbbab56d3641deda
test "$(sha "$lamp")" = c0e0bc2f3e46bc69f1ce15631987a85fac5a56679705647450019ddd80c8049b
for sdk in iphoneos macosx;do
 if [[ "$sdk" == iphoneos ]];then min=-mios-version-min=16.0;else min=-mmacosx-version-min=13.0;fi
 for part in LegacyFleetStock FleetStockLamp;do
  if [[ "$part" == LegacyFleetStock ]];then src=$legacy;else src=$lamp;fi
  cp "$src" "$out/$part.metal"
  xcrun --sdk "$sdk" metal "$min" -c "$out/$part.metal" -o "$out/$sdk-$part.air"
 done
 xcrun --sdk "$sdk" metallib "$out/$sdk-LegacyFleetStock.air" "$out/$sdk-FleetStockLamp.air" -o "$out/$sdk-OriginalFleetPreview.metallib"
 echo "ORIGINAL_PLATE_REAL_FLEET_METALLIB_BUILT $sdk $(sha "$out/$sdk-OriginalFleetPreview.metallib")"
done
N=(FleetStockResources FleetStockMetal FleetLampParameters FleetStockLampMetal LegacyFleetParameters LegacyFleetMetal NativeVehicleFinish NativeOriginalStripe NativeGarageCatalog GarageCatalogData.generated NativeGarageCatalogSelection TuningSetup TuningSelection TuningStockData.generated OriginalFleetBrowse)
files=();for x in "${N[@]}";do files+=("$D/$x.swift");done
compile "$L/gate/OriginalGaragePlateFleetMetalChecks.swift" "$out/fleet-plate-metal-check"
"$out/fleet-plate-metal-check" "$fleet" "$out/macosx-OriginalFleetPreview.metallib"
