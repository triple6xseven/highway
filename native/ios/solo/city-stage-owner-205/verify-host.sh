#!/usr/bin/env bash
# Host actual Stage, no product/drawable admission or release activation.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
graph=$1; owner=$2; repo=$3; prior=$4; full=$5; physical=$6; visual=$7
previous="$here/../city-sw-owner-205"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(node -p process.versions.node)" = 24.24.0
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin"
git -C "$owner" archive "$pin" src | tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
node "$here/street-route.mjs" "$tmp/pin" "$tmp/route.json"
echo "73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22  $tmp/route.json" | sha256sum --check
python3 "$here/visual-owners.py" "$full/collision-source.json" "$visual/CityStreetPlacements"
python3 "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$tmp/sw205.json"
echo "273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8  $tmp/sw205.json" | sha256sum --check
python3 "$here/stage-overlay.py" "$graph" "$previous/overlay.py" "$tmp/overlay"
python3 "$here/compile-stage.py" "$graph" "$tmp/overlay" "$repo" "$owner"
"$tmp/overlay/stage" "$visual" "$prior" "$tmp/sw205.json" "$full" "$physical" "$tmp/route.json" | tee "$tmp/stage.log"
grep -E 'SW205_STAGE_CANDIDATE committed=2067 .*firstEntry=1769 .*peak=4 .*maxResidual=0.0 mapChecks=2067 facade205=true actualDisplay=false' "$tmp/stage.log"
grep -F 'SW205_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true unqualifiedFootprintsExcluded=true drawable=false physicalDevice=false' "$tmp/stage.log"
