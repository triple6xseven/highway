#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");r4=$(realpath "$2");out=$3;py=${PYTHON:-python3};pin=2bb35b1ea71b80acae63d5effbf8e616adc08274
[[ $(uname -s) == Linux && $(uname -m) == x86_64 && $(node --version) == v24.24.0 && ! -e "$out" ]]
"$py" -B "$here/verify-r4-original.py" "$r4" "$repo/native/ios/solo/highway-free-ride-rigid-source"
git -C "$repo" fetch --no-tags --depth=1 origin "$pin"
# Source contract's bdbde5d7... is the `src` subtree, not the full
# Git commit tree. Keep both immutable identities and current source scope.
[[ $(git -C "$repo" rev-parse "$pin^{tree}") == e5052a610331c40605b22b665b1c7b9d363d72b4 ]]
[[ $(git -C "$repo" rev-parse "$pin:src") == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
[[ $(git -C "$repo" rev-parse 'HEAD:src') == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
echo FREE_RIDE_EXACT_ORIGINAL_COMMIT_AND_SRC_SUBTREE_PASS
"$py" -B "$here/extract-original-visual-inputs.py" "$r4" "$out";out=$(realpath "$out");mkdir "$out/source" "$out/native-gpu-r1" "$out/native-horizon-r1"
# Original geometry/game source only. No audio/music assets or recordings.
git -C "$repo" archive "$pin" src public/road.wasm public/islands.glb package.json | tar -xf - -C "$out/source"
for n in original-chase-oracle.mjs export-actual-scene.mjs original-stock-plaza-oracle-r5.mjs make-wide-road-gpu-oracle-r2.mjs original-horizon-oracle.mjs;do cp "$here/$n" "$out/source/$n";done
cp "$here/render-original-egl-r2.py" "$out/native-gpu-r1/";cp "$here/render-original-horizon-egl.py" "$out/native-horizon-r1/"
(cd "$out/source"; node -e 'const fs=require("node:fs"),p=JSON.parse(fs.readFileSync("package.json"));if(p.dependencies.three!=="0.187.0")process.exit(1);fs.renameSync("package.json","original-package.json");fs.writeFileSync("package.json",JSON.stringify({private:true,type:"module",dependencies:{three:"0.187.0","@napi-rs/canvas":"0.1.100"}}))'
 npm install --ignore-scripts --omit=dev --package-lock=false --no-audit --no-fund
 [[ $(node -p "require('@napi-rs/canvas/package.json').version") == 0.1.100 ]]
 node --input-type=module -e 'import * as T from "three";import {createCanvas} from "@napi-rs/canvas";if(T.REVISION!=="187"||createCanvas(1,1).width!==1)process.exit(1)'
 node original-chase-oracle.mjs "$out/camera-inputs.json" "$out/ORIGINAL-CHASE-r2.json"
 node export-actual-scene.mjs "$out/original-scene-r3" "$out/scene-inputs.json"
 node original-stock-plaza-oracle-r5.mjs "$out/original-stock-plaza-r5" "$out/camera-inputs.json" "$out/scene-inputs.json" "$out/ORIGINAL-CHASE-r2.json"
 node make-wide-road-gpu-oracle-r2.mjs "$out/native-gpu-r1/source-inputs-r2"
 node original-horizon-oracle.mjs "$out/native-horizon-r1/original-horizon-r1")
"$py" -B "$out/native-gpu-r1/render-original-egl-r2.py" "$out/native-gpu-r1/source-egl"
"$py" -B "$out/native-horizon-r1/render-original-horizon-egl.py" "$out/native-horizon-r1/source-egl"
"$py" -B "$here/verify-source-bundle.py" "$out" --write-seal
