#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);msl=$(realpath "$1");out=$2
[[ $(uname -s) == Darwin && ! -e "$out" ]]
printf '%s  %s\n' bbf7ac66d911ec1d3d674aba22ad9e710ecc61e485fba0a0e31251a2449c1899 "$msl" | shasum -a 256 -c -
mkdir "$out";out=$(realpath "$out")
xcrun --sdk iphoneos metal -c -mios-version-min=16.0 "$msl" -o "$out/SwitchbackDevice.air"
xcrun --sdk iphoneos metallib "$out/SwitchbackDevice.air" -o "$out/SwitchbackScene-device.metallib"
xcrun --sdk iphonesimulator metal -c "$msl" -o "$out/SwitchbackSimulator.air"
xcrun --sdk iphonesimulator metallib "$out/SwitchbackSimulator.air" -o "$out/SwitchbackScene-simulator.metallib"
shasum -a 256 "$out"/*.metallib > "$out/SHADERS.txt"
# These are compiled candidate libraries, never a package or installed app.
