#!/usr/bin/env bash
# No product activation; all generated graph/record/route inputs isolated.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$1; owner=$2; repo=$3; prior=$4; full=$5; cooked=$6; physical=$7; previous=$8; collisions=$9; projection=${10}
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$temp/pin"
git -C "$owner" archive "$pin" src | tar -xf - -C "$temp/pin"
printf '{"type":"module"}\n' >"$temp/pin/package.json"
EXTEND=1 TURN_X=-222 NORTH_X=-229 CRUISE=7 node "$here/orbital-route.mjs" "$temp/pin" "$temp/route.json"
python3 - "$temp/route.json" <<'PY'
import hashlib,sys
assert hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest()=="99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf"
PY
python3 "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$temp/north115.json"
python3 "$here/orbital-overlay.py" "$graph" "$previous/overlay.py" "$temp/overlay"
"$here/compile.sh" "$graph" "$temp/overlay" "$collisions" "$projection"
"$temp/overlay/check" "$prior" "$temp/north115.json" "$full" "$cooked" "$physical" "$temp/route.json"
