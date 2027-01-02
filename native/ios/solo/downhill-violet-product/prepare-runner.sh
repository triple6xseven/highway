#!/usr/bin/env bash
set -euo pipefail
o="$RUNNER_TEMP/violet-fixtures"
lane=native/ios/solo/downhill-violet-source
product=native/ios/solo/downhill-violet-product
cmp "$o/source/source-receipt.json" "$lane/SOURCE-RECEIPT.json"
cmp "$o/scene/scene-receipt.json" "$lane/SCENE-RECEIPT.json"
echo 'a81fd9559923aed29cb464a9baf02831ede9abecd185dd424fa837886b3fb232  '"$o/drive.json" | shasum -a 256 -c
echo 'd111355fc8b49dc1b2fde0b589417f992e81c7bf368ee65b03c59f1c5696e40c  '"$RUNNER_TEMP/violet-stage-proof/pb.json" | shasum -a 256 -c
bash native/ios/solo/city-west-orchid147-product/prepare-runner.sh
python3 -B "$lane/materialize-native.py" "$RUNNER_TEMP/product-selected" "$o/source" "$o/native"
python3 -B native/ios/solo/downhill-violet-metal/prepare-metal.py "$RUNNER_TEMP/product-selected" "$o/scene" "$o/render"
python3 -B native/ios/solo/downhill-violet-stage/prepare-stage.py "$RUNNER_TEMP/product-selected" "$o/native" "$o/render" "$o/stage"
diag=edf36f0e95ca2615318c25ca3a3028fbe02869fb
# Disjoint owner branch, immutable exact SHA, only its own source lane into scratch.
git fetch --depth 1 --no-tags origin "$diag";mkdir "$RUNNER_TEMP/diag-source"
git archive "$diag" native/ios/solo/city-tidal-drawable-diagnostics | tar -xf - -C "$RUNNER_TEMP/diag-source"
python3 -B "$RUNNER_TEMP/diag-source/native/ios/solo/city-tidal-drawable-diagnostics/prepare.py" "$RUNNER_TEMP/product-selected" "$RUNNER_TEMP/diagnostics-selected"
python3 -B "$product/compose.py" "$RUNNER_TEMP/product-selected" "$o/stage" "$RUNNER_TEMP/diagnostics-selected" "$RUNNER_TEMP/combined-selected" | tee "$o/combined-graph.json"
cmp "$o/combined-graph.json" "$product/GRAPH.json"
