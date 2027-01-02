#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");r4=$(realpath "$2");prior=$(realpath "$3");out=$4;py=${PYTHON:-python3};pin=2bb35b1ea71b80acae63d5effbf8e616adc08274
[[ $(uname -s) == Linux && $(uname -m) == x86_64 && $(node --version) == v24.24.0 && ! -e "$out" ]]
old=${HIGHWAY_PRIOR_VISUAL_LANE:-$repo/native/ios/solo/highway-free-ride-visual-source};r4lane=${HIGHWAY_R4_LANE:-$repo/native/ios/solo/highway-free-ride-rigid-source}
"$py" -B "$old/verify-r4-original.py" "$r4" "$r4lane"
"$py" -B "$old/verify-source-bundle.py" "$prior"
[[ $(git -C "$repo" rev-parse "$pin:src") == bdbde5d7dbbece7035d350a02891de8e59e17daf && $(git -C "$repo" rev-parse "$pin^{tree}") == e5052a610331c40605b22b665b1c7b9d363d72b4 ]]
mkdir "$out";out=$(realpath "$out");mkdir "$out/source" "$out/gpu-source-r1"
"$py" -B "$here/prepare-existing-resources.py" "$repo" "$out/existing-resources"
"$py" -B "$here/extract-full-source.py" "$r4" "$prior" "$out"
cp "$prior/original-stock-plaza-r5/PLAZA-DESCRIPTORS.json" "$out/PLAZA-DESCRIPTORS.json"
# Original geometry/game source only. No audio/music assets or recordings.
git -C "$repo" archive "$pin" src public/road.wasm public/islands.glb package.json | tar -xf - -C "$out/source"
for n in original-full-normal-chase.mjs original-close-stock.mjs export-full-original-scene-r4.mjs original-full-horizon.mjs;do cp "$here/$n" "$out/source/$n";done
for n in render-original-full-egl.py read-original-full-texture-mips.py;do cp "$here/$n" "$out/gpu-source-r1/$n";done
(cd "$out/source";node -e 'const fs=require("node:fs"),p=JSON.parse(fs.readFileSync("package.json"));if(p.dependencies.three!=="0.187.0")process.exit(1);fs.renameSync("package.json","original-package.json");fs.writeFileSync("package.json",JSON.stringify({private:true,type:"module",dependencies:{three:"0.187.0","@napi-rs/canvas":"0.1.100"}}))'
 if [[ -n ${HIGHWAY_LOCAL_NODE_MODULES:-} ]];then ln -s "$(realpath "$HIGHWAY_LOCAL_NODE_MODULES")" node_modules;else npm install --ignore-scripts --omit=dev --package-lock=false --no-audit --no-fund;fi
 [[ $(node -p "require('@napi-rs/canvas/package.json').version") == 0.1.100 ]]
 node --input-type=module -e 'import * as T from "three";import {createCanvas} from "@napi-rs/canvas";import fs from "node:fs";if(T.REVISION!=="187"||createCanvas(1,1).width!==1)process.exit(1);fs.writeFileSync("../SOURCE-CHUNKS-r187.json",JSON.stringify(T.ShaderChunk))'
 node original-full-normal-chase.mjs "$out/full-camera-inputs.json" "$out/ORIGINAL-FULL-NORMAL-CHASE.json"
 node original-close-stock.mjs "$out/close-stock-source-r1" "$out/full-camera-inputs.json" "$out/full-scene-tape.json" "$out/ORIGINAL-FULL-NORMAL-CHASE.json"
 node export-full-original-scene-r4.mjs "$out/full-scene-source-r4" "$out/full-scene-tape.json" "$out/ORIGINAL-FULL-NORMAL-CHASE.json" "$out/full-camera-inputs.json" "$out/close-stock-source-r1/CLOSE-STOCK.json"
 node original-full-horizon.mjs "$out/full-horizon-source-r1")
"$py" -B "$here/repack-source-scene.py" "$out/full-scene-source-r4" "$out/existing-resources/scenery.json" "$out/packed-scene-r1"
"$py" -B "$out/gpu-source-r1/render-original-full-egl.py" "$out/full-source-egl-r1" "$out/existing-resources/FleetStockV1/plate-alpha.bin"
"$py" -B "$out/gpu-source-r1/read-original-full-texture-mips.py" "$out/full-disjoint-texture-mips-r1" "$out/existing-resources/FleetStockV1/plate-alpha.bin"
"$py" -B "$here/verify-full-source.py" "$here" "$out" --write-seal
