#!/usr/bin/env bash
# Inputs: exact prior reef116 source graph, prior private52 asset root,
# original source closure Git checkout, full pinned source,
# Ashley build recipe checkout, original physics owner checkout,
# fresh output directory.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
g=$(realpath "$1"); donor=$(realpath "$2"); src=$(realpath "$3"); full=$(realpath "$4"); repo=$(realpath "$5"); owner=$(realpath "$6"); output=$7
[[ ! -e "$output" && $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse HEAD) == c2400efa5cdf94075fe21b2c36635b503bda8bf2 ]]
(cd "$here" && sha256sum -c SHA256SUMS)
mkdir "$output"; out=$(realpath "$output")
cp -R "$donor" "$out/assets"
physical="$out/assets/CityHeliosPhysicalAssetsX44"
python3 -B "$here/export9899.py" "$physical/terrain-private-lastlight-halo116117.json" "$full" "$physical/terrain-private-lastlight-reef9899.json" > "$out/archive-receipt.json"
cmp "$out/archive-receipt.json" "$here/archive-receipt.json"
python3 -B "$here/overlay9899.py" "$g" "$out/graph" "$physical/terrain-private-lastlight-reef9899.json"
node "$here/oracle.mjs" "$src" "$here/source-pins.json" "$out/tape.json"
echo "742da25cd54f350e1045d9912730a1a08bc9a191a38300c8cf84ea929d704ce2  $out/tape.json" | sha256sum -c
node "$here/certificate.mjs" "$src" "$here/source-pins.json" "$full/collision-source.json" "$out/tape.json" > "$out/certificate-receipt.json"
cmp "$out/certificate-receipt.json" "$here/certificate-receipt.json"
python3 -B "$here/compile.py" "$repo" "$out/graph" "$owner" "$out/module"
"${SWIFTC:-swiftc}" -use-ld=bfd -parse-as-library -swift-version 5 -I "$out/module" -L "$out/module" -lCity9899ReefCorridor -Xlinker -rpath -Xlinker "$out/module" "$here/StageChecks.swift" -o "$out/module/stage"
"$out/module/stage" "$out/assets" "$out/tape.json" | tee "$out/native-receipt.txt"
cmp "$out/native-receipt.txt" "$here/native-receipt.txt"
