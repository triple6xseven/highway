#!/usr/bin/env bash
# This reconstructs a source-only product candidate; no activation, Apple link or IPA.
set -euo pipefail
lane=native/ios/solo/downhill-ember-aurora-product
source83=native/ios/solo/downhill-ember-aurora-source
# Existing exact #82 artifact preparation, and #83 frozen dual-fixtures previously downloaded from run 53281755426.
bash native/ios/solo/downhill-orchard-product/prepare-runner.sh
base="$RUNNER_TEMP/orchard-selected";f="$RUNNER_TEMP/dual-fixtures";o="$RUNNER_TEMP/eight-route-selected"
python3 -B "$source83/materialize.py" "$base" "$f/ember/geometry" "$f/aurora/geometry" "$f/product-native" | tee "$f/product-native-graph.txt"
cmp "$f/product-native-graph.txt" "$source83/NATIVE-GRAPH.json"
python3 -B "$source83/prepare-metal.py" "$base" "$f/ember/scene" "$f/aurora/scene" "$f/product-render" | tee "$f/product-render-graph.txt"
cmp "$f/product-render-graph.txt" "$source83/RENDER-GRAPH.json"
python3 -B "$lane/prepare-product.py" "$base" "$f/product-native" "$f/product-render" "$source83" native/ios/solo/downhill-orchard-product/PRODUCT-FLAGS.json "$o" | tee "$RUNNER_TEMP/eight-route-graph.json"
cmp "$RUNNER_TEMP/eight-route-graph.json" "$lane/GRAPH.json"
python3 -B - "$lane/GRAPH.json" "$lane/PRODUCT-FLAGS.json" <<'PY'
import json,sys,pathlib
p,f=map(pathlib.Path,sys.argv[1:]);assert json.loads(p.read_bytes())['flags']==json.loads(f.read_bytes())
PY
