#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
SRC="$1"; COMP="$2"; ASSET="$3"; GL="$4"; OUT="$5"
test "$(uname -s)" = Darwin
test ! -e "$OUT"; mkdir -p "$OUT"
hash(){ shasum -a 256 "$1"|awk '{print $1}'; }
test "$(hash "$SRC/CityReefWhale.metal")" = 0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6
test "$(hash "$SRC/CityReefWhaleAsset.swift")" = 1a08b8397d0e5326009608cb4b8200e030a606868ea818c0c470d5a9595d999c
test "$(hash "$SRC/CityReefWhaleSource.swift")" = 4bdfb411e17a9ead7d023463236d56843d8764b5b991b0ec835c9938c3e3aaa1
test "$(hash "$SRC/CityReefWhaleDrawPlan.swift")" = e6fd6182aa0044734894c5f6648c73cea6810146f642f5bc0c09df740e25d5b4
test "$(hash "$SRC/CityReefWhaleMetal.swift")" = 5e0393a5bada5e45f8375d10467703ad4761d226837a2209fb772f62afee3fd5
test "$(hash "$D/ArchiveDigest.swift")" = 4786d5c2950f3e5b19fd9b62241abe704931458b7cebe4e8531233e43d00f57b
test "$(hash "$COMP")" = effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e
test "$(hash "$ASSET")" = 2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110
test "$(hash "$GL/gl-receipt.json")" = e78eb766f3b3e6b9d737b8d95b1ddee55c7a4a8d98de55e4a93fca5bf478926c
python3 -B "$D/prepare-owners.py" "$SRC/CityReefWhaleMetal.swift" "$OUT/private-owners"
xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c "$SRC/CityReefWhale.metal" -o "$OUT/whale-ios16.air"
xcrun --sdk iphoneos metallib "$OUT/whale-ios16.air" -o "$OUT/whale-ios16.metallib"
xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$SRC/CityReefWhale.metal" -o "$OUT/whale.air"
xcrun --sdk macosx metallib "$OUT/whale.air" -o "$OUT/whale.metallib"
xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$D/Markers.metal" -o "$OUT/markers.air"
xcrun --sdk macosx metallib "$OUT/markers.air" -o "$OUT/markers.metallib"
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O \
  -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION -D HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE \
  "$D/ArchiveDigest.swift" "$SRC/CityReefWhaleSource.swift" "$SRC/CityReefWhaleAsset.swift" "$D/RecordedWhalePlan.swift" \
  "$SRC/CityReefWhaleMetal.swift" "$OUT/private-owners/"*.swift "$D/AppleWhaleProbe.swift" -o "$OUT/probe"
"$OUT/probe" "$COMP" "$ASSET" "$OUT/whale.metallib" "$OUT/markers.metallib" "$OUT/frames" > "$OUT/probe.log"
python3 -B "$D/compare-cross.py" "$COMP" "$GL" "$OUT/frames" | tee "$OUT/compare.log"
