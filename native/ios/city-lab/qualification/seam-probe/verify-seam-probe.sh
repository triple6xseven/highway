#!/bin/bash
# Dedicated source-only diagnostics; never install/publish/activate app.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../../.." && pwd)
cd "$root"
base=f0304aa7234b2401560706f7f3327a3cd17d6f70
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ "$(git rev-parse "$base^{tree}")" == b2a1e0c5de00a1cc7d8baf2670bf183b74f688c6 ]]
[[ "$(git rev-parse "$pin:src")" == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ "$(git rev-parse HEAD:src)" == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
[[ "$(node -p 'process.version')" == v24.24.0 ]]
[[ "$(node -p 'process.versions.v8')" == 13.6.233.17-node.66 ]]
git merge-base --is-ancestor "$base" HEAD
if git diff --name-only "$base" HEAD | grep -Ev '^native/ios/city-lab/qualification/seam-probe/|^\.github/workflows/highway-city-x11-seam-probe\.yml$'; then
  echo 'Unexpected non-probe source change' >&2; exit 1
fi
git diff --quiet HEAD --
head=$(git rev-parse HEAD)
mode=${1:-host}
if [[ "$mode" == generate ]]; then
  [[ $# == 2 ]];node "$here/generate-seam-probe.mjs" "$2";exit
fi
[[ "$mode" == host || "$mode" == run ]] || { echo 'Use host, generate <output>, or run <canonical> <actual>' >&2;exit 1; }
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
world=native/ios/city-lab/world
physics=native/ios/core/physics
node --version;swiftc --version;uname -sm
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
  "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" \
  "$world/vehicle-motion/CityVehicleMotion.swift" "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
  "$world/vehicle-controls/CityVehicleControls.swift" "$here/CityX11SeamProbe.swift" -o "$tmp/probe"
if [[ "$mode" == host ]]; then
  [[ $# -le 1 ]];node "$here/generate-seam-probe.mjs" "$tmp/oracle.json"
  [[ "$(node -p 'process.platform+"/"+process.arch')" == linux/x64 ]]
  "$tmp/probe" "$world/fixtures/HeliosOrbitalTiles.json" "$head" --require-linux-baseline "$tmp/oracle.json"
else
  [[ $# == 3 ]];"$tmp/probe" "$world/fixtures/HeliosOrbitalTiles.json" "$head" --diagnostic "$2" "$3"
fi
git diff --quiet HEAD --
