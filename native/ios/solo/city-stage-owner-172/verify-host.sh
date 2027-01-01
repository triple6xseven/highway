#!/usr/bin/env bash
# Exact stock digital route and actual source Stage; no live app gate change.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$1; owner=$2; repo=$3; prior=$4; full=$5; physical=$6; visual=$7; previous=$8
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$temp/pin"
git -C "$owner" archive "$pin" src | tar -xf - -C "$temp/pin"
printf '{"type":"module"}\n' >"$temp/pin/package.json"
node "$here/digital-route.mjs" "$temp/pin" "$temp/route.json"
python3 -B "$here/visual-owners.py" "$full/collision-source.json" "$visual/CityStreetPlacements"
python3 -B "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$temp/east172.json"
python3 -B "$here/stage-overlay.py" "$graph" "$previous/overlay.py" "$temp/overlay"
python3 -B "$here/compile-stage.py" "$graph" "$temp/overlay" "$repo" "$owner"
"$temp/overlay/stage" "$visual" "$prior" "$temp/east172.json" "$full" "$physical" "$temp/route.json"
