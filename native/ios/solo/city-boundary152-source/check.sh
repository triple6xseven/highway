#!/usr/bin/env bash
# Usage: bash check.sh SOURCE_OWNER_GIT BUILD58_WAVE48_JSON FULL_SOURCE_DIR NEW_WORKDIR
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
repo=$(git -C "$1" rev-parse --show-toplevel);old=$(realpath "$2");full=$(realpath "$3");w=$4
[[ ! -e "$w" ]];mkdir "$w";w=$(realpath "$w")
[[ $(node --version) == v24.24.0 ]]
observer="$here/../city-dry-network-source/frozen-source/prepare-route-source.py"
echo "7f89eb3262e26a63af637581a20d0c7ff3f4bd2bc2c23bffd824ccec67d152cc  $observer" | sha256sum -c
python3 -B "$observer" "$repo" "$w/source"
args=("$full/collision-source.json" "$full/height.bin" "$full/height.json")
python3 -B "$here/build_delta.py" "$old" "${args[@]}" "$w/delta.json"
node "$here/check_route.mjs" "$w/source" "$old" "$w/delta.json" "$w/receipt.json" "$w/commands.json"
cmp "$w/receipt.json" "$here/route-receipt.json"
# Forced mismatches: another donor, a tampered tile after generation, and overwriting a result.
cp "$old" "$w/not-donor.json";printf '\n' >> "$w/not-donor.json"
if python3 -B "$here/build_delta.py" "$w/not-donor.json" "${args[@]}" "$w/invalid.json" >/dev/null 2>&1;then exit 2;fi
[[ ! -e "$w/invalid.json" ]]
cp "$w/delta.json" "$w/not-delta.json";printf '\n' >> "$w/not-delta.json"
if node "$here/check_route.mjs" "$w/source" "$old" "$w/not-delta.json" "$w/invalid.json" >/dev/null 2>&1;then exit 3;fi
[[ ! -e "$w/invalid.json" ]]
if python3 -B "$here/build_delta.py" "$old" "${args[@]}" "$w/delta.json" >/dev/null 2>&1;then exit 4;fi
echo 'CITY_152_SOURCE_PASS old48Refuses=true poseMatchesReportedFloor=true unseen153Unavailable=true sourceDeltaOnly=true nativeStage=false drawable=false'
