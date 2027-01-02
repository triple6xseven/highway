#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");out=$(realpath -m "$2")
[[ ! -e "$out" && "$out" != "$repo" && "$out/" != "$repo/"* ]]
pin=2bb35b1ea71b80acae63d5effbf8e616adc08274
tree=bdbde5d7dbbece7035d350a02891de8e59e17daf
[[ $(git -C "$repo" rev-parse "$pin:src") == "$tree" && $(git -C "$repo" rev-parse HEAD:src) == "$tree" ]]
mkdir -p "$out/source" "$out/node_modules/three"
git -C "$repo" archive "$pin" src public/road.wasm public/islands.glb package.json package-lock.json scripts/road.rs | tar -xf - -C "$out/source"
# Lockfile is exact original archive. Download only the one required package,
# no npm scripts, unlocked resolver or browser/mobile application execution.
cd "$out"
node --input-type=module -e 'import {readFileSync} from "node:fs"; import assert from "node:assert/strict";const p=JSON.parse(readFileSync("source/package-lock.json")).packages["node_modules/three"];assert.equal(p.version,"0.187.0");assert.equal(p.resolved,"https://registry.npmjs.org/three/-/three-0.187.0.tgz");assert.equal(p.integrity,"sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==")'
curl -fsSL --retry 2 --connect-timeout 20 --max-time 120 'https://registry.npmjs.org/three/-/three-0.187.0.tgz' -o three-0.187.0.tgz
printf '%s  %s\n' '422bbb47e0a687c0acb59b18d6e24e4969d595fa3b66d34b57b985f0996d9372c1dc0b43bbd71166572744a90093c638cfa28ac37e73ed8ed4addee3598f1eb4' three-0.187.0.tgz | sha512sum -c -
tar -xzf three-0.187.0.tgz -C node_modules/three --strip-components=1 --no-same-owner
cp "$here/generate-visual.mjs" ./generate-visual.mjs
node --max-old-space-size=4096 ./generate-visual.mjs
cmp generated/MANIFEST.json "$here/VISUAL-SOURCE-MANIFEST.json"
# Existing original non-circuit witness; copy exactly, don't rewrite imports.
helper=source/native/ios/solo/highway;mkdir -p "$helper"
cp "$repo/native/ios/solo/highway/original-scenery.mjs" "$repo/native/ios/solo/highway/scenery-oracle.mjs" "$helper/"
printf '%s  %s\n' 5d4d2b0b3ae54ec79e1f3536e5dcee1b8882603afedfe4be4d0095386b92cdb6 "$helper/original-scenery.mjs" e413e72b5eec9179c828e1f009e26b16c06a0e9b70414ba10b700f81a1bc968f "$helper/scenery-oracle.mjs" | sha256sum -c -
node "$helper/scenery-oracle.mjs" "$out/old-highway-scene-fixtures.json"
printf '%s  %s\n' 5e5f3994ef748c77ed126c9d052c5865f69e219bf5e9572ce6c694fdd46a56c8 old-highway-scene-fixtures.json | sha256sum -c -
python3 -B "$here/verify-visual-resources.py" "$repo" "$out"
