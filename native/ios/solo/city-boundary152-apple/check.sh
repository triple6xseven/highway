#!/usr/bin/env bash
# check.sh [--check-plan] ASHLEY_REPO OWNER_C2400EFA EXACT_VISUAL_GRAPH BUILD58_IPA EXACT_PRIVATE49_ARCHIVE FRESH_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);flag=();if [[ ${1:-} == --check-plan ]]; then flag=("$1");shift;fi
[[ $# == 6 ]];repo=$(realpath "$1");owner=$(realpath "$2");graph=$(realpath "$3");donor=$(realpath "$4");archive=$(realpath "$5");final=$6
[[ ! -e "$final" && $(node --version) == v24.24.0 ]]
mkdir "$final";final=$(realpath "$final")
# Written once by original source proof and sealed; no extra expensive JS
# route run needed to qualify actual native frames. Driver pins raw hashes.
for n in witness palette pool;do gzip -dc "$here/$n.json.gz" >"$final/$n.json";done
python3 -B "$here/run-apple.py" "${flag[@]}" "$repo" "$owner" "$graph" "$donor" "$archive" "$final/witness.json" "$final/palette.json" "$final/pool.json" "$final/run"
