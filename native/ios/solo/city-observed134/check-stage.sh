#!/usr/bin/env bash
# Actual selected source physical-only 134 cache/Stage, no release.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(realpath "${1:?repo with frozen existing proof scripts}"); owner=$(realpath "${2:?original source owner checkout}"); graph=$(realpath "${3:?exact hardened91 graph}"); old91=$(realpath "${4:?exact 91 archive}"); source=$(realpath "${5:?exact collision-source.json}"); height=$(realpath "${6:?full height.bin with manifest sibling}"); assets=$(realpath "${7:?existing actual old91 prepared bundle root, matched collision sibling}"); tapes=$(realpath "${8:?exact six source tape directory}"); work=${9:?new workspace-backed output}; selector=${10:-}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp"; work=$(realpath "$work"); export TMPDIR="$work/tmp"
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
python3 "$here/export134.py" "$old91" "$here/SouthObserved134Plans.generated.json" "$source" "$height" "$work/observed134.json"
python3 "$here/overlay134.py" "$graph" "$work/observed134.json" "$here/SouthObserved134Plans.generated.json" "$work/graph"
cp -a "$assets" "$work/resources"; cp "$work/observed134.json" "$work/resources/CityHeliosPhysicalAssetsX44/terrain-observed-134.json"
python3 "$here/compile-stage.py" "$repo" "$work/graph" "$owner" "$work/stage-temp"
if [[ -n "$selector" ]]; then "$work/stage-temp/stage" "$work/resources" "$tapes" "$selector"; else "$work/stage-temp/stage" "$work/resources" "$tapes"; fi
