#!/usr/bin/env bash
# Read-only qualification graph and pinned source, test artifacts in temp.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
original=$1; owner=$2; prior=$3; height=$4; collision=$5; assets=$6; fullStore=$7; projection=$8
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$temp/pin"
git -C "$owner" archive "$pin" src | tar -xf - -C "$temp/pin"
printf '{"type":"module"}\n' >"$temp/pin/package.json"
node "$here/route.mjs" "$temp/pin" "$temp/route.json"
python3 "$here/export.py" "$height/collision-source.json" "$prior" "$height/height.bin" "$temp/north115.json"
python3 "$here/overlay.py" "$original" "$temp/graph"
"$here/compile.sh" "$original" "$temp/graph" "$fullStore" "$projection"
"$temp/graph/check" "$prior" "$temp/north115.json" "$height" "$collision" "$assets" "$temp/route.json"
