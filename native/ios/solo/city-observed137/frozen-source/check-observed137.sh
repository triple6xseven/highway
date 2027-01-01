#!/usr/bin/env bash
# Exact original source controls and one actual matched physical-only Stage.
# Generates scratch artifacts, never changes checkout, renderer or release.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
repo=$(realpath "${1:?repository containing frozen prior proof scripts}")
owner=$(realpath "${2:?repository containing exact original source git tree}")
base=$(realpath "${3:?exact frozen 347-file 134 graph}")
assets=$(realpath "${4:?exact actual matched 134 resource root}")
full=$(realpath "${5:?original full collision-source.json}")
height=$(realpath "${6:?original full height.bin with manifest sibling}")
modules=$(realpath "${7:?pinned Node node_modules}")
work=${8:?new workspace-backed output}
wallOracle=${9:-}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp"; work=$(realpath "$work")
export TMPDIR="$work/tmp" HIGHWAY_NODE_MODULES="$modules"
[[ $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:package-lock.json) == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
node -e 'if(require(process.argv[1]).version!=="0.187.0")process.exit(1)' "$modules/three/package.json"
prior="$repo/native/ios/solo/city-dry-network-source/frozen-source"; evidence="$repo/native/ios/solo/city-dry-network-source/frozen-evidence"
ledger="$evidence/CityWestDryOrchidLedger.generated.json"
proj="$prior/projections"
(cd "$prior"&&sha256sum -c SHA256SUMS)
[[ $(sha256sum "$ledger"|cut -d' ' -f1) == c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788 ]]
python3 "$prior/prepare-route-source.py" "$owner" "$work/source-pair"
ln -s "$modules" "$work/source-pair/node_modules"
ln -s "$modules" "$work/source-pair/original/node_modules"
a="$assets/CityHeliosPhysicalAssetsX44"
python3 "$here/export137.py" "$a/terrain-observed-134.json" "$ledger" "$full" "$height" "$work/terrain-observed-137.json"
python3 "$here/overlay137.py" "$base" "$work/terrain-observed-137.json" "$ledger" "$work/graph3"
python3 "$here/compat137.py" "$work/graph3" "$work/graph4"
python3 "$here/road137.py" "$work/graph4" "$work/graph5"
cp -a "$assets" "$work/resources"
cp "$work/terrain-observed-137.json" "$work/resources/CityHeliosPhysicalAssetsX44/terrain-observed-137.json"
# Only new source route required: no old 134 baseline rerun.
node "$prior/replay.mjs" "$work/source-pair" "$a/terrain-observed-134.json" "$a/terrain-asterion-48.json" "$prior/west-three-orchid-final.capsule.json" "$work/tapes" capsule
for label in west-stem-contact west-other-stem-contact; do
  node "$here/replay-stem.mjs" "$work/source-pair" "$work/terrain-observed-137.json" "$here/$label.capsule.json" "$work/tapes" capsule
done
paths=("$work/tapes/west-three-orchid-final.json" "$work/tapes/west-stem-contact.json" "$work/tapes/west-other-stem-contact.json")
node "$here/make-road-oracle.mjs" "$work/source-pair/original" "$work/road-oracle.json" "${paths[@]}"
node "$prior/capture-orchid.mjs" "$work/source-pair/original" "$ledger" "$work/CityOriginalOrchidKernelWitness.generated.json"
for check in archive road geometry flag-on flag-off;do
  mkdir "$work/$check"
  bash "$here/compile-$check.sh" "$work/graph5" "$proj" "$work/$check"
  case $check in
    road) "$work/$check/check" "$work/resources" "$work/road-oracle.json";;
    geometry) "$work/$check/check" "$work/resources" "$work/CityOriginalOrchidKernelWitness.generated.json";;
    *) "$work/$check/check" "$work/resources";;
  esac
done
# Independent old grounded response regression, optional exact prior oracle.
if [[ -n "$wallOracle" ]];then
  wallOracle=$(realpath "$wallOracle");mkdir "$work/wall"
  bash "$here/compile-wall-regression.sh" "$work/graph5" "$proj" "$work/wall"
  "$work/wall/check" "$work/resources" "$wallOracle"
fi
mkdir "$work/legacy-modules"
"${SWIFTC:-swiftc}" -typecheck -swift-version 5 -module-cache-path "$work/legacy-modules" "$work/graph5/CityTileArchive.swift" "$work/graph5/CityFullHeightStore.swift"
python3 "$here/compile-stage-final.py" "$repo" "$work/graph5" "$owner" "$work/stage"
"$work/stage/stage" "$work/resources" "${paths[@]}"
