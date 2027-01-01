#!/usr/bin/env bash
# check.sh [--check-plan] ASHLEY_REPO OWNER_C2400EFA EXACT_VISUAL_GRAPH BUILD58_IPA EXACT_PRIVATE49_ARCHIVE FRESH_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);check_plan=false;if [[ ${1:-} == --check-plan ]]; then check_plan=true;shift;fi
[[ $# == 6 ]];repo=$(realpath "$1");owner=$(realpath "$2");graph=$(realpath "$3");donor=$(realpath "$4");archive=$(realpath "$5");final=$6
[[ ! -e "$final" && $(node --version) == v24.24.0 ]]
mkdir "$final";final=$(realpath "$final")
# Written once by original source proof and sealed; no extra expensive JS
# route run needed to qualify actual native frames. Driver pins raw hashes.
for n in witness palette pool;do gzip -dc "$here/$n.json.gz" >"$final/$n.json";done
# macOS ships Bash 3.2: an empty array expanded with nounset aborts the
# actual (non-check-plan) invocation. Use an explicit scalar branch.
if [[ "$check_plan" == true ]]; then
    python3 -B "$here/run-apple.py" --check-plan "$repo" "$owner" "$graph" "$donor" "$archive" "$final/witness.json" "$final/palette.json" "$final/pool.json" "$final/run"
else
    python3 -B "$here/run-apple.py" "$repo" "$owner" "$graph" "$donor" "$archive" "$final/witness.json" "$final/palette.json" "$final/pool.json" "$final/run"
fi
