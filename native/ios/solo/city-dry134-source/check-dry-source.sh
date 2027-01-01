#!/usr/bin/env bash
# Isolated actual native Stage source-only camera prefix + original source visual evidence. No live draw.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); repo=$(realpath "${1:?repo with frozen existing compiler}"); owner=$(realpath "${2:?actual original revision owner}"); graph=$(realpath "${3:?exact frozen 134 graph}"); resources=$(realpath "${4:?exact actual 134 resources}"); source=$(realpath "${5:?exact original source root with authenticated Three dependency link}"); collision=$(realpath "${6:?full original collision-source.json}"); north=$(realpath "${7:?exact observed91 original tape directory}"); south=$(realpath "${8:?exact observed134 original tape directory}"); work=${9:?new workspace-backed output}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp"; work=$(realpath "$work"); export TMPDIR="$work/tmp"; cd "$work"
export HIGHWAY_NODE_MODULES=$(realpath "$source/node_modules")
for f in camera-overlay.py compile-camera.py StageHostExtension.swift.txt StageChecks.swift; do cp "$here/$f" .;done
node "$here/audit.mjs" "$source" "$north" "$south" "$resources"
python3 "$here/export-envelope.py" "$resources" DrySouthFacadeEnvelope.generated.json
python3 "$here/export-facades.py" "$owner" "$resources" "$work/DrySouthFacadeEnvelope.generated.json" "$work/facade-assets"
python3 camera-overlay.py "$graph"; cp StageChecks.swift overlay/
python3 compile-camera.py "$repo" "$owner" "$graph"
overlay/stage "$resources" "$south/tape-south.json" "$work/actual-camera.json"
git -C "$owner" show 9c9b6057e748332cb172de3b7a96a4158debb9c6:public/islands.glb >islands.glb
node "$here/verify-camera-source.mjs" "$source" "$resources" "$south/tape-south.json" "$work/actual-camera.json" "$work/facade-assets/DrySouthFacadeReceipt.json" "$work/islands.glb"
node "$here/export-pine-catalog.mjs" "$source" "$collision"
node "$here/verify-pine-matrices.mjs" "$source" "$work/islands.glb" "$work/actual-camera.json" "$work/CityOriginalPinePlacements.generated.json" "$work/DrySouthActualPineSelections.generated.json"
