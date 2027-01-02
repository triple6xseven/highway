#!/usr/bin/env bash
# Clone-independent preparation of exact original witness tapes and source archive.
set -euo pipefail
repo=$(realpath "${1:?repository}")
assets=$(realpath "${2:?actual 281-file base resources}")
full=$(realpath "${3:?collision-source.json}")
height=$(realpath "${4:?height.bin with sibling manifest}")
modules=$(realpath "${5:?node_modules with pinned three}")
out=${6:?new output directory}
[[ ! -e "$out" ]]; mkdir -p "$out"; out=$(realpath "$out")
[[ $(node --version) == v24.24.0 ]]
[[ $(git -C "$repo" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$repo" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:package-lock.json) == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
node -e 'if(require(process.argv[1]).version!=="0.187.0")process.exit(1)' "$modules/three/package.json"
here=$(cd "$(dirname "$0")"&&pwd)
prior="$repo/native/ios/solo/city-dry-network-source/frozen-source"; old="$repo/native/ios/solo/city-observed137/frozen-source"
ledger="$repo/native/ios/solo/city-dry-network-source/frozen-evidence/CityWestDryOrchidLedger.generated.json"
a="$assets/CityHeliosPhysicalAssetsX44"
python3 "$prior/prepare-route-source.py" "$repo" "$out/source-pair"
ln -s "$modules" "$out/source-pair/node_modules"
ln -s "$modules" "$out/source-pair/original/node_modules"
ln -s "$modules" "$out/source-pair/observer/node_modules"
python3 "$old/export137.py" "$a/terrain-observed-134.json" "$ledger" "$full" "$height" "$out/old-west137.json"
echo "fbdca30b73c383d8ea63512df5d426d4a2f4330c72743b4d16b0f3a7d88aa55f  $out/old-west137.json" | sha256sum -c
python3 "$here/export147.py" "$a/terrain-observed-north-corridor-144.json" "$ledger" "$full" "$height" "$out/terrain-observed-west-orchid-147.json"
echo "06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c  $out/terrain-observed-west-orchid-147.json" | sha256sum -c
cp -a "$assets" "$out/resources"
cp "$out/terrain-observed-west-orchid-147.json" "$out/resources/CityHeliosPhysicalAssetsX44/"
node "$prior/replay.mjs" "$out/source-pair" "$a/terrain-observed-134.json" "$a/terrain-asterion-48.json" "$prior/west-three-orchid-final.capsule.json" "$out/tapes" capsule
for label in west-stem-contact west-other-stem-contact; do
  node "$old/replay-stem.mjs" "$out/source-pair" "$out/old-west137.json" "$old/$label.capsule.json" "$out/tapes" capsule
done
