#!/usr/bin/env bash
# Inputs: exact prior dry116 source graph, prior private52 asset root,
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
# Same immutable private52 physical archive, no new data or shipping flag.
physical="$donor/CityHeliosPhysicalAssetsX44"
python3 -B "$here/overlay116reef.py" "$g" "$out/graph" "$physical/terrain-private-lastlight-halo116117.json"
node "$here/oracle.mjs" "$src" "$here/source-pins.json" "$out/tape.json"
echo "db74cdee8046234e755e1a5834caa6c0f8abacb565166166c6173d588d08292d  $out/tape.json" | sha256sum -c
node "$here/certificate.mjs" "$src" "$here/source-pins.json" "$full/collision-source.json" "$out/tape.json" > "$out/certificate-receipt.json"
cmp "$out/certificate-receipt.json" "$here/certificate-receipt.json"
python3 -B "$here/compile.py" "$repo" "$out/graph" "$owner" "$out/module"
"${SWIFTC:-swiftc}" -use-ld=bfd -parse-as-library -swift-version 5 -I "$out/module" -L "$out/module" -lCity116ReefCorridor -Xlinker -rpath -Xlinker "$out/module" "$here/StageChecks.swift" -o "$out/module/stage"
"$out/module/stage" "$donor" "$out/tape.json" | tee "$out/native-receipt.txt"
cmp "$out/native-receipt.txt" "$here/native-receipt.txt"
