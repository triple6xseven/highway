#!/usr/bin/env bash
# Use in the existing aggregate Apple job, no workflow or app of its own.
# arg1 exact integrated Swift dir (416 source graph); arg2 actual staged
# `ZxcAppearanceStockV1` folder from source-verified existing native package;
# arg3 fresh evidence/output directory. No donor binary reused for Player.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); D=${1:?verified aggregate Swift directory}; pack=${2:?actual staged ZxcAppearanceStockV1 folder}; out=${3:?new output directory}; test "$(uname -s)" = Darwin
# The existing product/stripe job remains the only Apple material job.
# Branch solely on the exact product flags, not user preference or test fallback.
plate_mode=$(python3 - "$here/../PRODUCT-FLAGS.json" <<'PYPLATE'
from pathlib import Path
import json,sys
flags=json.loads(Path(sys.argv[1]).read_text())
assert isinstance(flags,list) and all(isinstance(x,str) for x in flags) and len(flags)==len(set(flags))
print('enabled' if 'HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE' in flags else 'disabled')
PYPLATE
)
case "$plate_mode" in
 enabled)
  python3 -B "$here/check-plate-inputs.py" "$D" "$here/.."
  exec bash "$here/check-plate-metal.sh" "$D" "$pack" "$(dirname "$pack")/FleetStockV1" "$here/../metal/ZxcAdvancedPlayer.metal" "$here/../metal/ZxcOriginalStripe.metal" "$here/gate/OriginalStripeMetalChecks.swift" "$out" "$here/../metal/LegacyFleetStock.metal" "$here/../metal/FleetStockLamp.metal"
  ;;
 disabled) ;;
 *) echo "Invalid plate capability selection" >&2; exit 1 ;;
esac
mkdir "$out"
sha() { shasum -a 256 "$1" | awk '{print $1}'; }
test "$(sha "$here/gate/ZxcAdvancedPlayer.baseline.metal.txt")" = a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81
test "$(sha "$here/gate/ZxcOriginalStripe.metal")" = 5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1
test "$(sha "$pack/catalog.json")" = ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81
test "$(sha "$pack/vehicles/zxc-mobile/geometry.json")" = 3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca
test "$(sha "$pack/vehicles/zxc-mobile/materials.json")" = 26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd
cp "$here/gate/ZxcAdvancedPlayer.baseline.metal.txt" "$out/ZxcAdvancedPlayer.metal"
cp "$here/gate/ZxcOriginalStripe.metal" "$out/ZxcOriginalStripe.metal"
for sdk in iphoneos macosx; do
 if [[ "$sdk" == iphoneos ]]; then min=-mios-version-min=16.0; else min=-mmacosx-version-min=13.0; fi
 for name in ZxcAdvancedPlayer ZxcOriginalStripe; do xcrun --sdk "$sdk" metal -std=metal3.0 "$min" -fno-fast-math -c "$out/$name.metal" -o "$out/$sdk-$name.air"; done
 xcrun --sdk "$sdk" metallib "$out/$sdk-ZxcAdvancedPlayer.air" "$out/$sdk-ZxcOriginalStripe.air" -o "$out/$sdk-Player.metallib"
 echo "ORIGINAL_STRIPE_REAL_METALLIB_BUILT $sdk $(sha "$out/$sdk-Player.metallib")"
done
# This Mac offscreen test drives the actual combined library with the six
# exact public symbols and authentic native checked stock/kit buffers.
N=(NativeAssetCatalog ZxcMaterialResource ZxcMaterialMetal BodyKitSelection BodyLookBook ZxcBodyAssetBinding ZxcAccessoryNativePack ZxcAccessoryMetal ZxcAccessoryKitStore ZxcAppearanceSelectionOwner ZxcCityOpaqueKit NativeVehicleFinish NativeOriginalStripe)
files=();for x in "${N[@]}";do files+=("$D/$x.swift");done
xcrun --sdk macosx swiftc -sdk "$(xcrun --sdk macosx --show-sdk-path)" -O -swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_ORIGINAL_GARAGE_STRIPE "${files[@]}" "$here/gate/OriginalStripeMetalChecks.swift" -o "$out/stripe-metal-check"
"$out/stripe-metal-check" "$pack" "$out/macosx-Player.metallib" "$out/ZxcOriginalStripe.metal"
# Caller may copy verified iphoneos-Player.metallib to existing app's exact
# `Player.metallib` resource path only after aggregate SDK/link success.
