#!/usr/bin/env bash
# Reconstruct both candidates using one shared #82 frozen source/resources; never a package runner.
set -euo pipefail
lane=native/ios/solo/city-camera-eight-route-union
src=native/ios/solo/city-camera-close-source
metal=native/ios/solo/city-camera-close-metal
hud=native/ios/solo/city-camera-hud-shortcut
bash native/ios/solo/downhill-ember-aurora-product/prepare-runner.sh
python3 -B "$src/materialize.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-source"
python3 -B "$src/materialize-product.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-source" "$RUNNER_TEMP/close-integrated" > "$RUNNER_TEMP/close-graph.json"
cmp "$RUNNER_TEMP/close-graph.json" "$src/GRAPH.json"
cmp "$RUNNER_TEMP/close-graph.json" "$RUNNER_TEMP/prior-close-stage/close-graph.json"
grep -q 'CITY_CLOSE_SOURCE_COMPARISON 6970 599711 .* failures 0 shortened 172 second 291 resets 26' "$RUNNER_TEMP/prior-close-stage/close-host.log"
[[ $(grep -c CITY_CLOSE_STAGE_SWITCH_PASS "$RUNNER_TEMP/prior-close-stage/close-host.log") == 3 ]]
python3 -B "$metal/prepare.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/close-integrated" "$RUNNER_TEMP/close-selected"
python3 -B "$hud/materialize.py" "$RUNNER_TEMP/close-selected" "$RUNNER_TEMP/shortcut-overlays" > "$RUNNER_TEMP/shortcut-overlay-graph.json"
cmp "$RUNNER_TEMP/shortcut-overlay-graph.json" "$hud/GRAPH.json"
python3 -B "$hud/compose.py" "$RUNNER_TEMP/close-selected" "$RUNNER_TEMP/shortcut-overlays" "$RUNNER_TEMP/shortcut-selected"
python3 -B "$lane/compose.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/eight-route-selected" "$RUNNER_TEMP/shortcut-selected" "$RUNNER_TEMP/union-selected" | tee "$RUNNER_TEMP/union-composed-graph.json"
