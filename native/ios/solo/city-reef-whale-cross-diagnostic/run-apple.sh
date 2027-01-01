#!/bin/bash
set -euo pipefail
D="$(cd "$(dirname "$0")"&&pwd)"
SRC="$1"; COMP="$2"; ASSET="$3"; GL="$4"; GLM="$5"; PRIOR="$6"; OUT="$7"
test "$(uname -s)" = Darwin
test ! -e "$OUT"; mkdir -p "$OUT"
hash(){ shasum -a 256 "$1"|awk '{print $1}'; }
test "$(hash "$SRC/CityReefWhale.metal")" = 0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6
test "$(hash "$SRC/CityReefWhaleAsset.swift")" = 1a08b8397d0e5326009608cb4b8200e030a606868ea818c0c470d5a9595d999c
test "$(hash "$SRC/CityReefWhaleSource.swift")" = 4bdfb411e17a9ead7d023463236d56843d8764b5b991b0ec835c9938c3e3aaa1
test "$(hash "$SRC/CityReefWhaleDrawPlan.swift")" = e6fd6182aa0044734894c5f6648c73cea6810146f642f5bc0c09df740e25d5b4
test "$(hash "$SRC/CityReefWhaleMetal.swift")" = 5e0393a5bada5e45f8375d10467703ad4761d226837a2209fb772f62afee3fd5
test "$(hash "$COMP")" = effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e
test "$(hash "$ASSET")" = 2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110
test "$(hash "$GL/gl-receipt.json")" = e78eb766f3b3e6b9d737b8d95b1ddee55c7a4a8d98de55e4a93fca5bf478926c
test "$(hash "$GLM/gl-diag-receipt.json")" = 51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684
test "$(hash "$PRIOR")" = 36fcc854eef7101b289ff533a707bcfa5e33c7afe47c2139b107ccabbc8fd018
test "$(hash "$D/blend-samples.json")" = ccddfbe7f40ba7cf27ce4df8e9749f988a3c6cce7240bf06280fad6b3e56cff7
test "$(hash "$D/blend-gl.json")" = 107caa773f1967d8fbef1e5664e48afbb46f2985d02203afce3b01fe5aaadb5f
python3 -B "$D/prepare.py" "$(dirname "$COMP")" "$SRC/CityReefWhale.metal" "$OUT/generated"
test "$(hash "$OUT/generated/DiagnosticWhale.metal")" = c3f9068a7b276a1450856c391c839ff9ed7370ffacee176e7f8203ee44ab08d0
python3 -B "$D/prepare-owners.py" "$SRC/CityReefWhaleMetal.swift" "$OUT/private-owners"
# Original root shader already qualified for device SDK in prior run. The
# only new shader is the private diagnostic; compile it for iOS16 and Mac.
xcrun --sdk iphoneos metal -std=metal3.0 -mios-version-min=16.0 -fno-fast-math -c "$OUT/generated/DiagnosticWhale.metal" -o "$OUT/diagnostic-ios16.air"
xcrun --sdk iphoneos metallib "$OUT/diagnostic-ios16.air" -o "$OUT/diagnostic-ios16.metallib"
for name in original diag marks;do
 case "$name" in original) S="$SRC/CityReefWhale.metal";;diag) S="$OUT/generated/DiagnosticWhale.metal";;marks) S="$D/Markers.metal";;esac
 xcrun --sdk macosx metal -std=metal3.0 -mmacosx-version-min=13.0 -fno-fast-math -c "$S" -o "$OUT/$name.air"
 xcrun --sdk macosx metallib "$OUT/$name.air" -o "$OUT/$name.metallib"
done
xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O \
 -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION -D HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE \
 "$D/ArchiveDigest.swift" "$SRC/CityReefWhaleSource.swift" "$SRC/CityReefWhaleAsset.swift" "$D/RecordedWhalePlan.swift" \
 "$SRC/CityReefWhaleMetal.swift" "$OUT/private-owners/WhaleLinearMetal.swift" "$D/AppleProbe.swift" -o "$OUT/probe"
"$OUT/probe" "$COMP" "$ASSET" "$OUT/original.metallib" "$OUT/diag.metallib" "$OUT/marks.metallib" "$D/blend-samples.json" "$OUT/frames" > "$OUT/probe.log"
# Always retain raw planes losslessly even if attribution fails. Archive
# these gzip files and receipts/logs; prior report-only artifact omitted raw.
find "$OUT/frames" -name '*.raw' -type f -print0 | xargs -0 gzip -n -6
python3 -B "$D/compare-portable.py" "$GL" "$GLM" "$OUT/frames" "$PRIOR" "$D/blend-samples.json" "$D/blend-gl.json" | tee "$OUT/compare.log"
