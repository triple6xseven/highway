#!/usr/bin/env bash
set -euo pipefail
lane=native/ios/solo/city-camera-hud-shortcut
src=native/ios/solo/city-camera-close-source
metal=native/ios/solo/city-camera-close-metal
bash native/ios/solo/downhill-orchard-product/prepare-runner.sh
python3 -B "$src/materialize.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-source"
python3 -B "$src/materialize-product.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-source" "$RUNNER_TEMP/close-integrated" > "$RUNNER_TEMP/close-graph.json"
cmp "$RUNNER_TEMP/close-graph.json" "$src/GRAPH.json"
cmp "$RUNNER_TEMP/close-graph.json" "$RUNNER_TEMP/prior-close-stage/close-graph.json"
grep -q 'CITY_CLOSE_SOURCE_COMPARISON 6970 599711 .* failures 0 shortened 172 second 291 resets 26' "$RUNNER_TEMP/prior-close-stage/close-host.log"
python3 -B "$metal/prepare.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-integrated" "$RUNNER_TEMP/close-selected"
python3 -B "$lane/materialize.py" "$RUNNER_TEMP/close-selected" "$RUNNER_TEMP/shortcut-overlays" > "$RUNNER_TEMP/shortcut-overlay-graph.json"
cmp "$RUNNER_TEMP/shortcut-overlay-graph.json" "$lane/GRAPH.json"
python3 -B "$lane/compose.py" "$RUNNER_TEMP/close-selected" "$RUNNER_TEMP/shortcut-overlays" "$RUNNER_TEMP/shortcut-selected" | tee "$RUNNER_TEMP/shortcut-composed-graph.json"
