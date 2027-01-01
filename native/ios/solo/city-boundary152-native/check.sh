#!/usr/bin/env bash
# usage: check.sh ASHLEY_REPO EXACT_BUILD58R2_SELECTED_GRAPH PHYSICS_OWNER_C2400EFA DONOR58_APP SOURCE_PROOF_DIRECTORY FRESH_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd); repo=$(realpath "$1"); g=$(realpath "$2"); owner=$(realpath "$3"); donor=$(realpath "$4"); src=$(realpath "$5"); output=$6
[[ ! -e "$output" && $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse HEAD) == c2400efa5cdf94075fe21b2c36635b503bda8bf2 ]]
mkdir "$output"; out=$(realpath "$output")
# Never mutate the supplied application or old archive.
cp -R "$donor" "$out/assets"
physical="$out/assets/CityHeliosPhysicalAssetsX44"
python3 -B "$here/prepare.py" "$g" "$physical/terrain-asterion-48.json" "$src/delta.json" "$out/graph" "$physical"
# A modified, otherwise parseable archive or delta must not create even a graph folder.
mkdir "$out/reject-assets";cp "$src/delta.json" "$out/foreign.json";printf '\n' >> "$out/foreign.json"
if python3 -B "$here/prepare.py" "$g" "$physical/terrain-asterion-48.json" "$out/foreign.json" "$out/rejected" "$out/reject-assets" >/dev/null 2>&1;then exit 2;fi
[[ ! -e "$out/rejected" && -z $(ls -A "$out/reject-assets") ]]
node "$here/oracle.mjs" "$src/source/original" "$src/commands.json" "$out/witness.json"
echo "e9c4b1f12913041ad9ce8e158d58ad3f013a2c0d47f4b9be398b27bce80a95f1  $out/witness.json" | sha256sum -c
python3 -B "$here/compile.py" "$repo" "$out/graph" "$owner" "$out/module"
bash "$here/link.sh" "$out/module"
"$out/module/stage" "$out/assets" "$out/witness.json" | tee "$out/native-receipt.txt"
