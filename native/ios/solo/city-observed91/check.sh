#!/usr/bin/env bash
# Real original source 91-archive and host physical-only Stage. No app, no CI.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(realpath "${1:?repository with frozen previous source proofs}")
owner=$(realpath "${2:?original source owner checkout}")
selected=$(realpath "${3:?exact selected48 graph}")
wave=$(realpath "${4:?exact wave48 archive}")
descriptor=$(realpath "${5:?exact observed91 capability descriptor}")
source=$(realpath "${6:?exact original full collision-source.json}")
height=$(realpath "${7:?exact full height.bin and sibling height.json}")
collision=$(realpath "${8:?exact collision.bin/collision.json directory}")
assets=$(realpath "${9:?existing actual selected48 asset root}")
tapes=$(realpath "${10:?four exact original source replay tape directory}")
work=${11:?new scratch output directory}
selector=${12:-}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp"; work=$(realpath "$work")
export TMPDIR="$work/tmp"
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
python3 "$here/export91.py" "$wave" "$descriptor" "$source" "$height" "$work/observed91.json"
python3 "$here/overlay91.py" "$selected" "$work/observed91.json" "$descriptor" "$work/archive-graph"
python3 "$here/matched91.py" "$repo" "$work/archive-graph" "$repo/native/ios/solo/city-source-collision-residency/CitySourceCollisionResidency.swift" "$repo/native/ios/solo/city-matched-collision/make-candidate.py" "$repo/native/ios/solo/city-matched-stage/make-stage-candidate.py" "$work/graph"
python3 "$here/harden91.py" "$work/graph" "$work/hardened"
cp -a "$assets" "$work/resources"
cp "$work/observed91.json" "$work/resources/CityHeliosPhysicalAssetsX44/terrain-observed-91.json"
cp -a "$collision" "$work/resources/CityFullCollisionStoreV1"
python3 "$here/compile-stage.py" "$repo" "$work/hardened" "$owner" "$work/stage-final"
if [[ -n "$selector" ]]; then "$work/stage-final/stage" "$work/resources" "$tapes" "$selector"; else "$work/stage-final/stage" "$work/resources" "$tapes"; fi
