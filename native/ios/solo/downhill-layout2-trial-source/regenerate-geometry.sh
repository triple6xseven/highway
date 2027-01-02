#!/usr/bin/env bash
set -euo pipefail
repo=$1
lanes=$2
out=$3
[[ $(uname -m) == x86_64 ]]
[[ $(node --version) == v24.24.0 ]]
mkdir -p "$out/highway-saltglass-original-20270102" "$out/highway-kestrel-vesper-original-20270102" "$out/highway-sunline-lantern-blacksun-original-20270102/sunline" "$out/highway-sunline-lantern-blacksun-original-20270102/lantern-rest" "$out/highway-sunline-lantern-blacksun-original-20270102/black-sun" "$out/highway-bassline-original-20270102"
node "$lanes/downhill-saltglass-source/generate.mjs" "$repo" "$out/highway-saltglass-original-20270102/geometry"
node "$lanes/downhill-kestrel-vesper-source/generate.mjs" "$repo" "$out/highway-kestrel-vesper-original-20270102/kestrel-geometry" 9
node "$lanes/downhill-kestrel-vesper-source/generate.mjs" "$repo" "$out/highway-kestrel-vesper-original-20270102/vesper-geometry" 10
node "$lanes/downhill-sunline-lantern-blacksun-source/generate.mjs" "$repo" "$out/highway-sunline-lantern-blacksun-original-20270102/sunline/geometry" 11
node "$lanes/downhill-sunline-lantern-blacksun-source/generate.mjs" "$repo" "$out/highway-sunline-lantern-blacksun-original-20270102/lantern-rest/geometry" 12
node "$lanes/downhill-sunline-lantern-blacksun-source/generate.mjs" "$repo" "$out/highway-sunline-lantern-blacksun-original-20270102/black-sun/geometry" 13
node "$lanes/downhill-bassline-source/generate.mjs" "$repo" "$out/highway-bassline-original-20270102/geometry" 16
