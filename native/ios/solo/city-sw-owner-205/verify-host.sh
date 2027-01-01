#!/usr/bin/env bash
# Exact actual Build54 lower physical owner, host-only archive candidate.
# Usage: verify-host.sh build54Graph repo sealed38 fullHeightDir donorResourceRoot
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
graph="$1";repo="$2";prior="$3";full="$4";resources="$5"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
(
  cd "$resources"
  sha256sum --check <<'PINS'
0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a  CityFullHeightStoreV1/height.bin
2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42  CityFullHeightStoreV1/height.json
b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9  CityHeliosPhysicalAssetsX44/traffic-only-elevation.bin
913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5  CityHeliosPhysicalAssetsX44/traffic-registry.json
PINS
)
python3 -B "$here/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$tmp/sw205.json"
echo "273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8  $tmp/sw205.json" | sha256sum --check
python3 -B "$here/overlay.py" "$graph" "$tmp/overlay"
"$here/compile.sh" "$graph" "$tmp/overlay"
"$tmp/overlay/drive205" "$resources" "$prior" old "$tmp/old.json"
"$tmp/overlay/drive205" "$resources" "$tmp/sw205.json" candidate "$tmp/new.json"
"$tmp/overlay/drive205" "$resources" "$tmp/sw205.json" house "$tmp/house.json"
node "$here/replay.mjs" "$repo" "$tmp/old.json" "$tmp/new.json" "$tmp/house.json"
