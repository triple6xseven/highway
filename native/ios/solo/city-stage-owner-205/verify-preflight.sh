#!/usr/bin/env bash
# Exact original digital commands -> actual lower physical owner + Recover,
# pure native original-map model and authored visual street-pack parity.
# Does not grant Stage/Metal/UIKit/display admission.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
graph=$1; repo=$2; prior=$3; full=$4; resourceRoot=$5; visual=$6
previous="$here/../city-sw-owner-205";tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(node -p process.versions.node)" = 24.24.0
test "$(git -C "$repo" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin"
git -C "$repo" archive "$pin" src | tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
node "$here/street-route.mjs" "$tmp/pin" "$tmp/route.json"
echo "73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22  $tmp/route.json" | sha256sum --check
python3 "$here/visual-owners.py" "$full/collision-source.json" "$visual/CityStreetPlacements"
python3 "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$tmp/sw205.json"
echo "273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8  $tmp/sw205.json" | sha256sum --check
(
 cd "$resourceRoot"
 sha256sum --check <<'PINS'
0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a  CityFullHeightStoreV1/height.bin
2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42  CityFullHeightStoreV1/height.json
b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9  CityHeliosPhysicalAssetsX44/traffic-only-elevation.bin
913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5  CityHeliosPhysicalAssetsX44/traffic-registry.json
PINS
)
(
 cd "$graph"
 sha256sum --check <<'PINS'
0092c4e072f88a0f2f2e3821a7e0046184b90f7fddf771568d21d14d73514c8b  NativeCityMap.swift
3f20117f723ced854297a63ccb9731362d2ab763a85f9b72d70d72ee9e874a02  NativeCityMapSource.generated.swift
PINS
)
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  "$graph/NativeCityMap.swift" "$graph/NativeCityMapSource.generated.swift" "$here/MapChecks.swift" -o "$tmp/map"
"$tmp/map" "$tmp/route.json"
python3 "$previous/overlay.py" "$graph" "$tmp/overlay"
"$here/compile-digital.sh" "$graph" "$tmp/overlay"
"$tmp/overlay/digital-owner" "$resourceRoot" "$prior" "$tmp/sw205.json" "$tmp/route.json"
