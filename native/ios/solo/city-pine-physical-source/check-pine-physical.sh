#!/usr/bin/env bash
# Exact original source-only pine physical mapping and shared kernel proof.
# No source owner admission, renderer, release, or Git writes.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); graph=$(realpath "${1:?exact 134 graph}"); resources=$(realpath "${2:?actual 134 resource siblings}"); source=$(realpath "${3:?pinned original source with Three dependency}"); collision=$(realpath "${4:?original full collision-source.json}"); catalog=$(realpath "${5:?exact pine visual placement catalogue}"); coverage=$(realpath "${6:?exact dry south original camera selection coverage}"); tape=$(realpath "${7:?exact original tape-south.json}"); work=${8:?new workspace-backed output}
[[ ! -e "$work" ]]; mkdir -p "$work/tmp"; work=$(realpath "$work"); export TMPDIR="$work/tmp"; cd "$work"
node "$here/audit-pine-physical.mjs" "$source" "$collision" "$resources/CityHeliosPhysicalAssetsX44/terrain-observed-134.json" "$catalog" "$coverage" "$tape"
node "$here/capture-pine-responses.mjs" "$source" "$work/CityOriginalPinePhysicalLedger.generated.json"
node "$here/capture-prior-controls.mjs" "$source" "$work/CityOriginalPinePhysicalLedger.generated.json" "$resources/CityHeliosPhysicalAssetsX44/terrain-observed-134.json"
python3 "$here/overlay-pine-response.py" "$graph" "$work/graph"
"$here/compile-check.sh" "$graph" "$work"
"$work/check" "$resources" "$work/CityOriginalPinePhysicalLedger.generated.json" "$work/CityOriginalPineResponseWitness.generated.json" "$work/CityPriorStreetResponseControl.generated.json"
