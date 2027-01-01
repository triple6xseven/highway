#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
SRC="$1"; INPUT="$2"; GL="$3"; OUT="$4"
test "$(uname -s)" = Darwin
test ! -e "$OUT"; mkdir -p "$OUT"
hash(){ shasum -a 256 "$1"|awk '{print $1}'; }
finish(){
  rc=$?
  set +e
  printf '%s\n' "SHOAL_APPLE_RUN_EXIT=$rc rawArtifactsRetained=true" > "$OUT/status.txt"
  if test -d "$OUT/frames" && test ! -e "$OUT/raw-frames.zip"; then
    python3 -B "$D/bundle-raw.py" "$OUT/frames" "$OUT/raw-frames.zip" > "$OUT/raw-artifact.log" 2>&1
  fi
  exit "$rc"
}
trap finish EXIT
test "$(hash "$SRC/overlay/CityReefShoal.swift")" = 524dbc6c073ebc92cdf570f006eb6bdbaddfff2e4d8e279fcfb9005110610a2a
test "$(hash "$SRC/CityReefShoalMetalLayout.swift")" = 3e0d975aad5a715a1a033cf0ce060eb42d80bf6ed84b45ec14a062a0906eef9e
test "$(hash "$SRC/CityReefShoal.metal")" = e6f58c24a9d7908464a7ff5b2ae6e7c7b586551d79b1f636fe2316a65be665d8
test "$(hash "$INPUT/compact.json")" = 9e97a45e410869daa9474f75c7772257bfcb559d1ff9116fc1ef5c06b18f4445
test "$(hash "$INPUT/ReefShoal.assets.bin")" = f395cd961b345b83f75431812d4b58e80b7b7ab07a508591f25aeeb5d439479a
test "$(hash "$GL/gl-receipt.json")" = 084cc11425cb0c543f7d253fe7439af2263643a77f381d4fb603c0153587be27
python3 -B "$D/prepare-layout.py" "$SRC/CityReefShoalMetalLayout.swift" "$OUT/PrivateProbeLayout.swift" | tee "$OUT/prepare-layout.log"
{
  xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c "$SRC/CityReefShoal.metal" -o "$OUT/shoal-ios16.air"
  xcrun --sdk iphoneos metallib "$OUT/shoal-ios16.air" -o "$OUT/shoal-ios16.metallib"
  xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -swift-version 5 -parse-as-library -typecheck -D HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION "$D/ArchiveDigest.swift" "$SRC/overlay/CityReefShoal.swift" "$OUT/PrivateProbeLayout.swift"
  echo 'SHOAL_IPHONEOS16_METAL_AND_SWIFT_SDK_PASS actualSDK=true physicalDevice=false'
} 2>&1 | tee "$OUT/iphoneos-sdk.log"
{
  xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$SRC/CityReefShoal.metal" -o "$OUT/shoal.air"
  xcrun --sdk macosx metallib "$OUT/shoal.air" -o "$OUT/shoal.metallib"
  xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$D/Markers.metal" -o "$OUT/markers.air"
  xcrun --sdk macosx metallib "$OUT/markers.air" -o "$OUT/markers.metallib"
  xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O -module-cache-path "$OUT/module-cache" -D HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION "$D/ArchiveDigest.swift" "$SRC/overlay/CityReefShoal.swift" "$OUT/PrivateProbeLayout.swift" "$D/RecordedShoalPlan.swift" "$D/RingLedger.swift" "$D/AppleShoalProbe.swift" -o "$OUT/probe"
  echo 'SHOAL_MACOS13_PROBE_COMPILE_PASS'
} 2>&1 | tee "$OUT/macos-compile.log"
"$OUT/probe" "$INPUT/compact.json" "$INPUT/ReefShoal.assets.bin" "$OUT/shoal.metallib" "$OUT/markers.metallib" "$OUT/frames" > "$OUT/probe.log" 2>&1
python3 -B "$D/audit.py" "$INPUT/compact.json" "$GL" "$OUT/frames" | tee "$OUT/audit.log"
