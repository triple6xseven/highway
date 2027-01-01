#!/bin/bash
set -euo pipefail
# No product package or CI launch. Run on actual Apple SDK/Metal host.
H="$(cd "$(dirname "$0")"&&pwd)"
OLD="$1"; OUT="$2"; TIDE="$3"
mkdir -p "$OUT"
test "$(shasum -a 256 "$OLD/CityParkedTraffic.metal"|cut -d' ' -f1)" = 4b38c1e02144de3366f3e5ff38b21240e1a77ff0328b82153786c13a11416089
test "$(shasum -a 256 "$OLD/ParkedMaterialCore.h"|cut -d' ' -f1)" = 8c346c06018ab9e0f2c2b9985fa359b0283df999f1b22826bf5565fdb7a94c43
xcrun -sdk macosx metal -std=metal2.3 -I "$OLD" -c "$OLD/CityParkedTraffic.metal" -o "$OUT/old.air"
xcrun -sdk macosx metallib "$OUT/old.air" -o "$OUT/old.metallib"
xcrun -sdk macosx metal -std=metal2.3 -I "$H" -c "$H/CityParkedTrafficReef.metal" -o "$OUT/reef.air"
xcrun -sdk macosx metallib "$OUT/reef.air" -o "$OUT/reef.metallib"
xcrun -sdk macosx swiftc -O -parse-as-library "$H/CityParkedReefUniformWords.swift" "$H/ParkedReefMetalSourceProbe.swift" -o "$OUT/probe"
"$OUT/probe" "$H/source/source.json" "$H/source/ParkedTraffic.native.bin" "$TIDE" "$OUT/old.metallib" "$OUT/reef.metallib"
