#!/usr/bin/env bash
# check.sh ASHLEY_REPO EXACT_PRIVATE_49_GRAPH OWNER_C2400EFA PRIVATE_49_ASSETS SOURCE_PROOF_DIRECTORY THREE_187_TGZ FRESH_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");graph=$(realpath "$2");owner=$(realpath "$3");assets=$(realpath "$4");source=$(realpath "$5");tarball=$(realpath "$6");out=$7
[[ ! -e "$out" && $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse HEAD) == c2400efa5cdf94075fe21b2c36635b503bda8bf2 ]]
python3 - "$tarball" <<'PY'
import hashlib,base64,sys
assert base64.b64encode(hashlib.sha512(open(sys.argv[1],'rb').read()).digest()).decode()=='Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA=='
PY
mkdir "$out";out=$(realpath "$out")
# Previous private lane remains sealed. Original module has no writes.
python3 -B "$here/prepare.py" "$graph" "$out/scene-graph"
real="$out/original";mkdir -p "$real/node_modules/three";cp -R "$source/source/original/src" "$real";cp "$source/source/original/package.json" "$real"
tar -xzf "$tarball" --strip-components=1 -C "$real/node_modules/three"
prior="$here/../city-boundary152-native/oracle.mjs"
echo "3d008155807fac2c533e0012701165be1afe49acc923d4e22e89a8848d6a03cd  $prior" | sha256sum -c
node "$prior" "$real" "$source/commands.json" "$out/witness.json"
node "$here/palette.mjs" "$real" "$out/witness.json" "$out/palette.json"
node "$here/pool.mjs" "$real" "$out/pool.json"
python3 -B "$here/compile.py" "$repo" "$out/scene-graph" "$owner" "$out/module"
bash "$here/link.sh" "$out/module" "$here/../city-boundary152-native/ContactChecks.swift"
"$out/module/scene" "$assets" "$out/witness.json" "$out/palette.json" "$out/pool.json" |tee "$out/native-receipt.txt"
