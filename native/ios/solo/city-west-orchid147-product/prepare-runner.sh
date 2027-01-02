#!/usr/bin/env bash
set -euo pipefail
n=native/ios/solo/original-gameplay-next
q="$n/qualification"
f="$n/final-north144"
v=native/ios/solo/visible-runtime-candidate
p="$RUNNER_TEMP/next-qualification"
final="$RUNNER_TEMP/north144-final"
visible="$RUNNER_TEMP/visible-qualification"
lane=native/ios/solo/downhill-pearl-source
west=native/ios/solo/city-west-orchid147-product
o="$RUNNER_TEMP/pearl-fixtures"
cmp "$o/source/source-receipt.json" "$lane/SOURCE-RECEIPT.json"
cmp "$o/scene/scene-receipt.json" "$lane/SCENE-RECEIPT.json"
echo "14469825e4efc3b8bb0e63b715803006f560afb837d284ca263edd8b9dcf3f9e  $o/drive.json" | shasum -a 256 -c
# PB is a distinct draft. Read exactly its two pure source/witness lanes into
# scratch, without merging, editing any other branch, or switching checkout.
pb=36abb69945f0d08dd104421fb37537b19db84857
git fetch --no-tags --depth=1 origin "$pb" c2400efa5cdf94075fe21b2c36635b503bda8bf2
mkdir "$RUNNER_TEMP/pb-source"
git archive "$pb" native/ios/solo/downhill-practice-pb native/ios/solo/downhill-practice-pb-ui | tar -xf - -C "$RUNNER_TEMP/pb-source"
python3 -B "$n/compose.py" "$RUNNER_TEMP/foundation/selected-product" "$RUNNER_TEMP/next-selected"
python3 -B "$q/prepare-qualification.py" native/ios/solo/original-gameplay-product "$p" "$n"
python3 -B "$f/prepare-final.py" "$RUNNER_TEMP/next-selected" "$p" "$RUNNER_TEMP/final-selected" "$final" "$RUNNER_TEMP/candidate-link" "$RUNNER_TEMP/city-replay"
python3 -B "$v/prepare-visible.py" "$RUNNER_TEMP/final-selected" "$final" "$RUNNER_TEMP/visible-selected" "$visible" "$RUNNER_TEMP/final-link"
python3 -B "$lane/materialize-native.py" "$RUNNER_TEMP/visible-selected" "$o/source" "$o/native"
python3 -B native/ios/solo/downhill-pearl-metal/prepare-metal.py "$RUNNER_TEMP/visible-selected" "$o/scene" "$o/render"
python3 -B native/ios/solo/downhill-pearl-stage/prepare-stage.py "$RUNNER_TEMP/visible-selected" "$o/native" "$o/render" "$o/stage"
python3 -B "$RUNNER_TEMP/pb-source/native/ios/solo/downhill-practice-pb/prepare-records.py" "$o/stage" "$o/pb-stage"
python3 -B native/ios/solo/city-west-orchid147/prepare147.py "$o/stage" "$RUNNER_TEMP/west-physical"
python3 -B native/ios/solo/city-west-orchid147-visual/prepare-visual.py "$RUNNER_TEMP/west-physical" "$RUNNER_TEMP/west-visual"
verified="$RUNNER_TEMP/west-apple/west-actual-verified/VERIFIED-APPLE.json"
cmp "$verified" "$west/VERIFIED-WEST-APPLE.json"
python3 -B "$west/prepare-product.py" "$o/stage" "$RUNNER_TEMP/west-visual" "$o/pb-stage" "$verified" "$RUNNER_TEMP/product-selected" 87cbd457e1d873a2d0a998eea8829bda1b4c39dbb6dcb0fe3c04338d0416951b
python3 -B "$n/assets/restore-next-assets.py" "$RUNNER_TEMP/foundation/product-assets" "$RUNNER_TEMP/next-assets"
