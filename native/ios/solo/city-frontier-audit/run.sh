#!/usr/bin/env bash
# Original owner Git checkout, verified full source directory, sealed 41 archive, cooked collision store, new output.
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
owner="$1";full="$2";combined="$3";cooked="$4";out="$5"
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$out"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
git -C "$owner" archive "$pin" src package.json | tar -xf - -C "$tmp"
python3 -B "$here/audit.py" "$full" "$combined" "$cooked" "$out"
node "$here/seams.mjs" "$tmp" "$out/seam-source.json"
node "$here/rock-families.mjs" "$tmp" "$out/rock-families.json"
python3 -B "$here/corridors.py" "$out" "$full"
(cd "$out";sha256sum -c <<'CHECK'
1b1d0fd8186addc47b7536aae20dfbc378d2a38aaf156cd2cc96d5c96ed6b17c  inventory.json
2cee71a6463fc05ddf78d8ee331a82d816805593f43f6a170136db13e9320855  seam-source.json
648acc1d783b5ea22f8061a96ab75c775ed7924d4ab32a1543f50512e217e932  rock-families.json
1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a  corridors.json
CHECK
)
