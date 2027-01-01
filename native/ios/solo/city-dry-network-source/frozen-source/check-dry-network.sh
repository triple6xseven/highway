#!/usr/bin/env bash
# Exact original compact controls -> new typed source checks only. No
# production flags, build, Apple qualification, shared graph edit, or IPA.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd); owner=$(realpath "${1:?original owner repository}"); modules=$(realpath "${2:?pinned Node node_modules}"); graph=$(realpath "${3:?exact 134 graph}"); resources=$(realpath "${4:?exact 134 resource sibling root}"); full=$(realpath "${5:?original full collision-source.json}"); height=$(realpath "${6:?original full height.bin}"); work=${7:?new workspace-backed dir}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp";work=$(realpath "$work");export TMPDIR="$work/tmp";export HIGHWAY_NODE_MODULES="$modules"
[[ $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:package-lock.json) == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
node -e 'if(require(process.argv[1]).version!=="0.187.0")process.exit(1)' "$modules/three/package.json"
python3 "$here/prepare-route-source.py" "$owner" "$work/source-pair"
ln -s "$modules" "$work/source-pair/node_modules"
ln -s "$modules" "$work/source-pair/original/node_modules"
a="$resources/CityHeliosPhysicalAssetsX44";source="$work/source-pair/original"
for label in alt223 west-clean-orchid west-three-orchid-final; do
  node "$here/replay.mjs" "$work/source-pair" "$a/terrain-observed-134.json" "$a/terrain-asterion-48.json" "$here/$label.capsule.json" "$work/tapes" capsule
done
node "$here/audit-orchid.mjs" "$source" "$full" "$a/terrain-observed-134.json" "$height" "$work/tapes/west-three-orchid-final.json" "$work/CityWestDryOrchidLedger.generated.json"
node "$here/capture-orchid.mjs" "$source" "$work/CityWestDryOrchidLedger.generated.json" "$work/CityOriginalOrchidKernelWitness.generated.json"
node "$here/audit-orchid-visual.mjs" "$source" "$resources" "$work/tapes/west-three-orchid-final.json" "$work/CityWestDryOrchidVisualPrerequisites.generated.json"
[[ $(sha256sum "$work/CityWestDryOrchidLedger.generated.json"|cut -d' ' -f1) == c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788 ]]
[[ $(sha256sum "$work/CityOriginalOrchidKernelWitness.generated.json"|cut -d' ' -f1) == 9334640c2e5b24a2dcc7dfad45343b5baddfe9c7949af4beb373c8cdecedd40f ]]
[[ $(sha256sum "$work/CityWestDryOrchidVisualPrerequisites.generated.json"|cut -d' ' -f1) == 9ae6ac66868787bdc062cb7a3e84659ada7f4988d4ea16dd4cdd109a76da8989 ]]
bash "$here/compile-orchid.sh" "$graph" "$here/projections" "$work"
"$work/check" "$resources" "$work/CityWestDryOrchidLedger.generated.json" "$work/CityOriginalOrchidKernelWitness.generated.json"
