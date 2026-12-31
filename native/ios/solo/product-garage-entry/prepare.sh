#!/usr/bin/env bash
set -euo pipefail
: "${RUNNER_TEMP:?fresh runner temp required}"
owner="$RUNNER_TEMP/owner"
git init -q "$owner"
git -C "$owner" fetch --no-tags --depth=1 https://github.com/triple6xseven/highway.git \
  c2400efa5cdf94075fe21b2c36635b503bda8bf2 \
  60f19a3af4cd176c6677045c095b4a65c8c8aff2 \
  6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c \
  fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f \
  57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa \
  0a7d0cb408d7595b0b17517c0ecad02208e94583 \
  9c9b6057e748332cb172de3b7a96a4158debb9c6
git -C "$owner" checkout -q --detach c2400efa5cdf94075fe21b2c36635b503bda8bf2
orbit=native/ios/appearance/integration/garage-orbit-continuity
lane=native/ios/solo/city-asterion-population
python3 -B "$orbit/prepare.py" "$owner" "$RUNNER_TEMP/build39"
python3 -B "$orbit/overlay.py" "$RUNNER_TEMP/build39" "$RUNNER_TEMP/orbit"
python3 -B native/ios/solo/city-glow-shared/overlay.py "$RUNNER_TEMP/orbit" "$owner" "$RUNNER_TEMP/glow"
python3 -B native/ios/solo/city-landmark-metal/overlay.py "$RUNNER_TEMP/glow" "$RUNNER_TEMP/landmark"
python3 -B native/ios/solo/city-live-relics/overlay.py "$RUNNER_TEMP/landmark" "$RUNNER_TEMP/relics"
python3 -B native/ios/solo/city-asterion-product/overlay.py "$RUNNER_TEMP/relics" "$owner" "$RUNNER_TEMP/asterion"
python3 -B native/ios/solo/city-street-dynamic/overlay.py "$RUNNER_TEMP/asterion" "$owner" "$RUNNER_TEMP/dynamic"
python3 -B native/ios/solo/city-street-shared/overlay.py "$RUNNER_TEMP/dynamic" "$RUNNER_TEMP/shared"
python3 -B native/ios/solo/city-asterion-palette/overlay.py "$RUNNER_TEMP/shared" "$RUNNER_TEMP/palette"
python3 -B native/ios/solo/city-asterion-source-frame/overlay.py "$RUNNER_TEMP/palette" "$RUNNER_TEMP/frame"
python3 -B "$lane/overlay.py" "$RUNNER_TEMP/frame" "$RUNNER_TEMP/populated"
air=native/ios/solo/city-biome-air
python3 -B "$air/overlay.py" "$RUNNER_TEMP/populated" "$RUNNER_TEMP/air"
scene=native/ios/solo/city-asterion-shared-scene
python3 -B "$scene/overlay.py" "$RUNNER_TEMP/air" "$RUNNER_TEMP/shared-scene"
core=native/ios/solo/city-asterion-complete-core
python3 -B "$core/overlay.py" "$RUNNER_TEMP/shared-scene" "$RUNNER_TEMP/complete-core"
decor=native/ios/solo/city-asterion-decoration
python3 -B "$decor/overlay.py" "$RUNNER_TEMP/complete-core" "$RUNNER_TEMP/decor"
orbital=native/ios/solo/city-asterion-orbital
python3 -B "$orbital/overlay.py" "$RUNNER_TEMP/decor" "$RUNNER_TEMP/orbital"
damage=native/ios/solo/city-asterion-damage
python3 -B "$damage/overlay.py" "$RUNNER_TEMP/orbital" "$RUNNER_TEMP/damage"
drive=native/ios/solo/city-asterion-damage-drive
python3 -B "$drive/overlay.py" "$RUNNER_TEMP/damage" "$RUNNER_TEMP/damage-drive"
if [[ "${1:-}" == "--damage-base-only" ]]; then exit 0; fi
python3 -B native/ios/solo/startup-menu-focus/overlay.py "$RUNNER_TEMP/build39" "$RUNNER_TEMP/build40"
python3 -B native/ios/solo/city-frame-validation/overlay.py "$RUNNER_TEMP/build40" "$RUNNER_TEMP/fast"
python3 -B native/ios/solo/city-frame-validation/product-overlay.py "$RUNNER_TEMP/shared" "$RUNNER_TEMP/fast" "$RUNNER_TEMP/legacy42"
product=native/ios/solo/city-asterion-product-drawable
python3 -B "$product/overlay.py" "$RUNNER_TEMP/damage-drive" "$RUNNER_TEMP/legacy42" "$RUNNER_TEMP/build43"
relics=native/ios/solo/city-expanded-relics
python3 -B "$relics/overlay.py" "$RUNNER_TEMP/build43" "$RUNNER_TEMP/pre-atomic" | tee "$RUNNER_TEMP/graph.log"
grep -Fx 'ASHLEY_EXPANDED_RELIC_GRAPH_PASS inputs=309 graphSHA=7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64 activation=flaggedCandidate' "$RUNNER_TEMP/graph.log"
python3 -B native/ios/solo/city-expanded-relic-atomic/overlay.py "$RUNNER_TEMP/pre-atomic" "$RUNNER_TEMP/build44" | tee "$RUNNER_TEMP/atomic-graph.log"
grep -Fx 'ASHLEY_EXPANDED_RELIC_ATOMIC_GRAPH_PASS inputs=309 graphSHA=06d01b31057c22fd0c1449f367cf00f26b8f93439c12b26e782a3e226100ea12 ownersChanged=1 oldBuildUnchanged=true' "$RUNNER_TEMP/atomic-graph.log"
python3 -B native/ios/solo/product-presentation-rate/overlay.py "$RUNNER_TEMP/build44" "$RUNNER_TEMP/build45" | tee "$RUNNER_TEMP/rate-graph.log"
grep -Fx 'ASHLEY_PRESENTATION_RATE_GRAPH_PASS inputs=310 graphSHA=008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983 physicsUnchanged=true' "$RUNNER_TEMP/rate-graph.log"
python3 -B native/ios/solo/product-garage-entry/overlay.py "$RUNNER_TEMP/build45" "$RUNNER_TEMP/candidate" | tee "$RUNNER_TEMP/garage-graph.log"
grep -Fx 'ASHLEY_GARAGE_ENTRY_GRAPH_PASS inputs=311 graphSHA=4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a noNewMode=true physicsUnchanged=true' "$RUNNER_TEMP/garage-graph.log"
