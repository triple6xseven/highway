#!/usr/bin/env bash
# Reconstruct the exact selected graph and authenticated 48-owner resources.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
b=native/ios
bash "$b/solo/product-garage-entry/prepare.sh"
python3 -B "$b/solo/product-city-map/overlay.py" "$RUNNER_TEMP/candidate" "$RUNNER_TEMP/map-candidate"
python3 -B "$b/solo/city-damage-continuous/overlay.py" "$RUNNER_TEMP/map-candidate" "$RUNNER_TEMP/continuous-candidate"
python3 -B "$b/solo/city-playability/overlay.py" "$RUNNER_TEMP/continuous-candidate" "$RUNNER_TEMP/playability-candidate"
python3 -B "$b/solo/city-expanded-admission/overlay.py" "$RUNNER_TEMP/playability-candidate" "$RUNNER_TEMP/expanded-admission"
python3 -B "$b/solo/city-budget-product/overlay.py" "$RUNNER_TEMP/expanded-admission" "$RUNNER_TEMP/build51"
python3 -B "$b/nextgen/interface/overlay.py" "$RUNNER_TEMP/build51" "$RUNNER_TEMP/folio"
python3 -B "$b/nextgen-sport/overlay.py" "$RUNNER_TEMP/build51" "$RUNNER_TEMP/folio" "$RUNNER_TEMP/sport-graph"
python3 -B "$b/nextgen-sport/project-source.py" "$RUNNER_TEMP/build51" "$RUNNER_TEMP/projected"
python3 -B "$b/nextgen-live/overlay.py" "$RUNNER_TEMP/sport-graph" "$RUNNER_TEMP/live"
python3 -B "$b/solo/city-route-stop/overlay.py" "$RUNNER_TEMP/live" "$RUNNER_TEMP/route-stop"
python3 -B "$b/solo/city-pool-portal-product/overlay.py" "$RUNNER_TEMP/route-stop" "$RUNNER_TEMP/build54"
lane="$b/solo/city-product-55"
python3 -B "$b/solo/city-command-latency/overlay.py" "$RUNNER_TEMP/build54" "$RUNNER_TEMP/latency"
python3 -B "$lane/overlay.py" "$RUNNER_TEMP/latency" "$RUNNER_TEMP/scope39"
python3 -B "$lane/depth-product.py" "$PWD" "$RUNNER_TEMP/scope39" "$RUNNER_TEMP/final55"
python3 -B "$b/solo/city-next-owner-115/export.py" "$RUNNER_TEMP/full-source/collision-source.json" "$RUNNER_TEMP/scene-assets/damage38.json" "$RUNNER_TEMP/full-source/height.bin" "$RUNNER_TEMP/north.json"
donor="$(find "$RUNNER_TEMP/donor54" -name 'Highway-Native-Lab-0.1.23-build54-city-contact-unsigned.ipa' -type f)"
sha=991117e4ddcbc87e34f6e465e39c82402d452822841e4a6cab466a88dbb6ed49
python3 -B "$lane/package54.py" --check-plan "$RUNNER_TEMP/final55" "$donor" "$sha" "$RUNNER_TEMP/north.json"
python3 -B "$lane/prepare-assets.py" "$donor" "$sha" "$RUNNER_TEMP/north.json" "$RUNNER_TEMP/bundle-root"
next="$b/solo/city-product-56"
python3 -B "$b/solo/city-helios-post/east-witness/export.py" "$RUNNER_TEMP/full-source/collision-source.json" "$RUNNER_TEMP/scene-assets/damage38.json" "$RUNNER_TEMP/full-source/height.bin" "$RUNNER_TEMP/east.json"
python3 -B "$b/solo/city-sw-owner-205/export.py" "$RUNNER_TEMP/full-source/collision-source.json" "$RUNNER_TEMP/scene-assets/damage38.json" "$RUNNER_TEMP/full-source/height.bin" "$RUNNER_TEMP/south.json"
python3 -B "$next/export41.py" "$RUNNER_TEMP/scene-assets/damage38.json" "$RUNNER_TEMP/north.json" "$RUNNER_TEMP/east.json" "$RUNNER_TEMP/south.json" "$RUNNER_TEMP/full-source/collision-source.json" "$RUNNER_TEMP/full-source/height.bin" "$RUNNER_TEMP/combined41.json"
echo "3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69  $RUNNER_TEMP/combined41.json" | shasum -a 256 -c
cp "$RUNNER_TEMP/combined41.json" "$RUNNER_TEMP/bundle-root/CityHeliosPhysicalAssetsX44/terrain-asterion-41.json"
python3 -B "$next/overlay41.py" "$RUNNER_TEMP/final55" "$RUNNER_TEMP/scope41"
python3 -B "$next/harden-prerequisites.py" "$RUNNER_TEMP/scope41" "$RUNNER_TEMP/hardened41"
wave="$b/solo/city-wave48"
route="$b/solo/city-wave48-routes"
selected="$b/solo/city-product-57"
# The complete corridor audit was reproduced and pinned by the source gate.
# Reconstruct the verified archive from its exact first-wave capsule instead of
# re-running every unrelated corridor and relying on GNU checksum semantics.
python3 -B "$selected/export-from-capsule.py" "$RUNNER_TEMP/combined41.json" "$RUNNER_TEMP/full-source/collision-source.json" "$RUNNER_TEMP/full-source/height.bin" "$RUNNER_TEMP/wave48.json"
python3 -B "$wave/overlay48.py" "$RUNNER_TEMP/hardened41" "$RUNNER_TEMP/wave48.json" "$RUNNER_TEMP/wave48"
python3 -B "$route/palm-owner-gate.py" "$RUNNER_TEMP/wave48" "$RUNNER_TEMP/stage48"
cp "$RUNNER_TEMP/wave48.json" "$RUNNER_TEMP/bundle-root/CityHeliosPhysicalAssetsX44/terrain-asterion-48.json"
python3 -B "$b/solo/city-light-prop-response/overlay.py" "$RUNNER_TEMP/stage48" "$RUNNER_TEMP/light.swift"
python3 -B "$selected/activate48.py" "$RUNNER_TEMP/stage48" "$RUNNER_TEMP/selected48" "$RUNNER_TEMP/light.swift"
python3 -B "$selected/verify-link.py" --check-plan "$PWD" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/selected48"
