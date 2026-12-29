#!/bin/sh
# No network. Caller supplies a read-only exact Agent X checkout (history must
# contain 9f12159, 60f19a3, 6a8e18e, fc5f2e3). No shared source edits.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
app=$(CDPATH= cd -- "$here/../.." && pwd)
root=$(CDPATH= cd -- "$app/../../.." && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/ashley-x34.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
mode=${1:-}; x=${2:-}; test -n "$x"
case "$mode" in
--graph) test "$#" -eq 2;python3 "$here/qualify-x34.py" "$x" "$tmp";exit;;
--graph-x35) test "$#" -eq 2;python3 "$here/qualify-x34.py" "$x" "$tmp" --x35;exit;;
--sdk-x35) test "$#" -eq 2;test "$(uname -s)" = Darwin;python3 "$here/qualify-x34.py" "$x" "$tmp" --sdk --x35;exit;;
--sdk) test "$#" -eq 2;test "$(uname -s)" = Darwin;python3 "$here/qualify-x34.py" "$x" "$tmp" --sdk;exit;;
--render) test "$#" -eq 3;test "$(uname -s)" = Darwin;;
*) echo '--graph|--sdk <x34-checkout> | --graph-x35|--sdk-x35 <x35-checkout> | --render <x34-checkout> <qualified-artifact-dir>'; exit 2;;
esac
test "$(git -C "$x" rev-parse HEAD)" = 9f121590d9e512a2134ac77395d44f1adf21949d
test -z "$(git -C "$x" status --porcelain --untracked-files=no)"
python3 "$x/native/ios/city-lab/frame/advanced-player-draw-x33/make-player-overlays.py" "$tmp/player"
test "$(shasum -a 256 "$tmp/player/ZxcAdvancedPlayer.metal" | awk '{print $1}')" = a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81
catalog="$x/native/ios/renderer/assets/contract";renderer="$root/native/ios/renderer"
python3 "$app/tests/restore-zxc-qualified-pack.py" "$root" "$catalog/catalog.v1.json" "$3" "$tmp/native"
# Actual JS/prepared mesh independently qualified by source digest and
# generated on this checkout with the repository's existing locked npm install.
node "$here/source-order.mjs" "$tmp/oracle" --sample
node "$app/finish/tests/source-finish-oracle.mjs" "$tmp/oracle/finish.json"
python3 - "$app/tests/ZxcAccessoryMetalChecks.swift" "$tmp/Target.swift" <<'PY'
import hashlib,sys
from pathlib import Path
src=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(src).hexdigest()=='d05b40849ff51375b31951fa00c84e756e44d84fbd3b18fd7649804f29725583'
s=src.decode().split('    static func pack(')[0].replace('@main enum ZxcAccessoryMetalChecks','enum ZxcAccessoryMetalChecks')
Path(sys.argv[2]).write_text(s+'}\n')
PY
for spec in legacy player;do
  if [ "$spec" = legacy ]; then src="$renderer/materials/ZxcMaterialShaders.metal";else src="$tmp/player/ZxcAdvancedPlayer.metal";fi
  xcrun --sdk macosx metal -fno-fast-math -c "$src" -o "$tmp/$spec.air"
  xcrun --sdk macosx metallib "$tmp/$spec.air" -o "$tmp/$spec.metallib"
done
xcrun --sdk macosx swiftc -O -swift-version 5 -parse-as-library "$catalog/NativeAssetCatalog.swift" "$renderer/materials/ZxcMaterialResource.swift" \
 "$renderer/materials/ZxcMaterialMetal.swift" "$renderer/NativeRendererMath.swift" "$app/BodyKitSelection.swift" "$app/BodyLookBook.swift" "$app/ZxcBodyAssetBinding.swift" \
 "$app/ZxcAccessoryNativePack.swift" "$app/ZxcAccessoryMetal.swift" "$app/ZxcAccessoryKitStore.swift" "$app/ZxcBodyPresentation.swift" "$app/ZxcAppearanceSelectionOwner.swift" \
 "$app/finish/NativeVehicleFinish.swift" "$app/city/ZxcCityOpaqueKit.swift" "$app/city/ZxcX34KitFrame.swift" "$tmp/Target.swift" "$here/ZxcX34MetalChecks.swift" -o "$tmp/gpu"
"$tmp/gpu" "$tmp/native" "$tmp/legacy.metallib" "$tmp/player.metallib" "$renderer/assets/ZxcMobile.json" "$renderer/assets/materials/ZxcMobile.materials.json" "$tmp/oracle"
