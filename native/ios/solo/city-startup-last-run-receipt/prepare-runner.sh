#!/usr/bin/env bash
set -euo pipefail
lane=native/ios/solo/city-startup-last-run-receipt
bash native/ios/solo/city-camera-hud-shortcut/prepare-runner.sh
python3 -B "$lane/materialize.py" "$RUNNER_TEMP/shortcut-selected" "$RUNNER_TEMP/startup-overlays" > "$RUNNER_TEMP/startup-overlay-graph.json"
cmp "$RUNNER_TEMP/startup-overlay-graph.json" "$lane/GRAPH.json"
python3 -B "$lane/compose.py" "$RUNNER_TEMP/shortcut-selected" "$RUNNER_TEMP/startup-overlays" "$RUNNER_TEMP/startup-selected" | tee "$RUNNER_TEMP/startup-composed-graph.json"
