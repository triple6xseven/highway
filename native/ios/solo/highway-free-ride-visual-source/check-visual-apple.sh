#!/usr/bin/env bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple Metal hardware/SDK required; no fake software substitute';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);native=$(realpath "$1");source=$(realpath "$2");out=$3;mkdir "$out";out=$(realpath "$out")
python3 -B "$here/verify-source-bundle.py" "$source"
receipt(){ python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["sourceGPU"][sys.argv[2]]["receiptSHA256"])' "$source/SOURCE-SEAL.json" "$1"; }
noise="$source/native-gpu-r1/source-inputs-r2/original-asphalt.rgba8"
xcrun --sdk macosx metal -fno-fast-math -c "$here/HighwayWideRoadHorizon.metal" -o "$out/visual.air"
xcrun --sdk macosx metallib "$out/visual.air" -o "$out/visual.metallib"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O "$here/HighwayWideRoadAppleChecks.swift" -o "$out/road-check"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O "$here/HighwayHorizonAppleChecks.swift" -o "$out/horizon-check"
status=0
"$out/road-check" "$native" "$source/native-gpu-r1/source-egl" "$(receipt road)" "$noise" "$out/visual.metallib" "$out/road-readback" | tee "$out/road-results.txt" || status=1
"$out/horizon-check" "$native" "$source/native-horizon-r1/original-horizon-r1" "$source/native-horizon-r1/source-egl" "$(receipt horizon)" "$noise" "$out/visual.metallib" "$out/horizon-readback" | tee "$out/horizon-results.txt" || status=1
exit "$status"
