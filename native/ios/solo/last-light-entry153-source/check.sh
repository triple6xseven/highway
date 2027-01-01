#!/usr/bin/env bash
# Source-only host qualification. Inputs: exact prior private49 graph,
# prior private49 asset root, original source closure, full pinned source,
# Ashley build recipe checkout, and original physics owner checkout.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
g=$(realpath "$1"); donor=$(realpath "$2"); src=$(realpath "$3"); full=$(realpath "$4"); repo=$(realpath "$5"); owner=$(realpath "$6"); output=$7
[[ ! -e "$output" && $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse HEAD) == c2400efa5cdf94075fe21b2c36635b503bda8bf2 ]]
(cd "$here" && sha256sum -c SHA256SUMS)
mkdir "$output"; out=$(realpath "$output")
cp -R "$donor" "$out/assets"
physical="$out/assets/CityHeliosPhysicalAssetsX44"
python3 -B "$here/export153.py" "$physical/terrain-private-48-plus-152.json" "$full" "$physical/terrain-private-lastlight-halo153.json" > "$out/archive-receipt.json"
cmp "$out/archive-receipt.json" "$here/archive-receipt.json"
python3 -B "$here/overlay153.py" "$g" "$out/graph" "$physical/terrain-private-lastlight-halo153.json"
node "$here/oracle.mjs" "$src" "$here/source-pins.json" "$out/tape.json"
echo "14a4ce7b95c45505f57deb7dee751f60341681d5596cfa96cfba6ba6e5aa1674  $out/tape.json" | sha256sum -c
node "$here/hazards.mjs" "$src" "$here/source-pins.json" > "$out/hazards-receipt.json"
cmp "$out/hazards-receipt.json" "$here/hazards-receipt.json"
python3 -B "$here/compile.py" "$repo" "$out/graph" "$owner" "$out/module"
"${SWIFTC:-swiftc}" -use-ld=bfd -parse-as-library -swift-version 5 -I "$out/module" -L "$out/module" -lCity153Halo -Xlinker -rpath -Xlinker "$out/module" "$here/StageChecks.swift" -o "$out/module/stage"
"$out/module/stage" "$out/assets" "$out/tape.json" | tee "$out/native-receipt.txt"
cmp "$out/native-receipt.txt" "$here/native-receipt.txt"
