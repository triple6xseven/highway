#!/bin/bash
# Original source-only qualification. Never activates the City app/stage.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
owner="$here/..";frame="$owner/..";pack="$frame/tower-pack";material="$frame/tower-material"
mode=${1:-};case "$mode" in --host|--negative-controls|--ios-sdk|--apple-probe) ;; *) echo 'usage: verify-tower-facade-metal.sh --host|--negative-controls|--apple-probe BUNDLE or --ios-sdk' >&2;exit 2;; esac
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
if [[ "$mode" == --ios-sdk ]]; then
  [[ $# == 1 && "$(uname -s)" == Darwin ]]
  sdk=$(xcrun --sdk iphoneos --show-sdk-path);test -d "$sdk"
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios18.0 -sdk "$sdk" -module-cache-path "$tmp/iosmodules" \
    "$material/CityTowerStockMaterial.swift" "$here/TowerFacadeMetalChecks.swift"
  xcrun --sdk iphoneos metal -fno-fast-math -I "$owner" -c "$owner/TowerFacadeStock.metal" -o "$tmp/tower-ios.air"
  echo 'TOWER_FACADE_IOS_SDK_PASS actual ARM64 iPhoneOS SDK Swift and MSL compilation only; no GPU/device/app claim'
  exit
fi
[[ $# == 2 ]];bundle=$(CDPATH= cd -- "$2" && pwd);python3 "$here/reference.py" verify "$bundle"
if [[ "$mode" == --apple-probe ]];then
  [[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]]
  xcrun --sdk macosx metal -fno-fast-math -I "$owner" -c "$owner/TowerFacadeStock.metal" -o "$tmp/tower.air"
  xcrun --sdk macosx metallib "$tmp/tower.air" -o "$tmp/tower.metallib"
  xcrun swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$material/CityTowerStockMaterial.swift" "$here/TowerFacadeMetalChecks.swift" -o "$tmp/actual"
  "$tmp/actual" "$bundle" "$pack" "$tmp/tower.metallib"
  exit
fi
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]]
cxx=${CXX:-clang++}
compile(){ "$cxx" -O2 -std=c++17 -ffp-contract=off -fno-fast-math -I "$1" "$here/HostChecks.cpp" -o "$2"; }
run(){ "$1" "$bundle/probes.bin" "$pack/TowerVertices.bin" "$pack/TowerIndices.bin"; }
compile "$owner" "$tmp/check";run "$tmp/check"
if [[ "$mode" == --negative-controls ]];then
  python3 - "$owner/TowerFacadeKernel.h" "$tmp" <<'PY'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();root=Path(sys.argv[2])
for name,old,new in [('remove-eotf','x<=0.04045f?x*0.0773993808f:tower_pow(x*0.9478672986f+0.0521327014f,2.4f)','x'),('shift-advert-slot','float(kind)-12.0f+(1.0f-tile.y)','float(kind)-11.0f+(1.0f-tile.y)'),('metal-y-not-source-y','tower_cross(dx,-dyDown)','tower_cross(dx,dyDown)'),('omit-gl-depth-remap','0.5f*(clip.z+clip.w)','clip.z'),('wrong-opaque-alpha','tower_eotf(color.z),1.0f','tower_eotf(color.z),0.0f')]:
 assert s.count(old)==1,name
 d=root/name;d.mkdir();(d/'TowerFacadeKernel.h').write_text(s.replace(old,new))
PY
  for pair in 'remove-eotf:actual source color/opaque alpha' 'shift-advert-slot:actual source UV mismatch' 'metal-y-not-source-y:actual lower-left source derivative normal' 'omit-gl-depth-remap:GL to Metal exact depth clip mapping' 'wrong-opaque-alpha:actual source color/opaque alpha';do
    name=${pair%%:*};expected=${pair#*:};compile "$tmp/$name" "$tmp/$name/check"
    if run "$tmp/$name/check" > "$tmp/$name.log" 2>&1;then echo "Unexpected actual compiled mutant survived: $name" >&2;exit 1;fi
    grep -F "FAIL: $expected" "$tmp/$name.log";echo "TOWER_FACADE_SHARED_KERNEL_MUTANT_REJECTED $name"
  done
fi
