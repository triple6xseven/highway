#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(git -C "$here" rev-parse --show-toplevel)"
cd "$root"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node "$here/tests/source-oracle.mjs" "$work/oracle.json" | tee "$work/oracle.log"
grep -Fx 'ASHLEY_WIDE_ORIGINAL_SOURCE_PASS plans=160 samples=19360 images=6 actualJS=true' "$work/oracle.log"
settings=("$root/native/ios/solo/settings/NativeSoloSettings.swift" "$root/native/ios/solo/settings/NativeSoloCameraCatalogue.generated.swift")
files=("${settings[@]}" "$here/NativeWideLensPlan.swift" "$here/NativeWideLensMetal.swift")
case "${1:-host}" in
host)
  python3 "$here/tests/execute-source-gles.py" "$work/oracle.json" | tee "$work/gles.log"
  grep -E '^ASHLEY_WIDE_GLES_PASS cases=160 samples=19360 maxUVError=.* originalGLSL=true$' "$work/gles.log"
  swift="${SWIFTC:-swiftc}"
  "$swift" -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$work/modules" "${settings[@]}" "$here/NativeWideLensPlan.swift" "$here/tests/WideLensHostChecks.swift" -o "$work/host"
  "$work/host" "$work/oracle.json" | tee "$work/host.log"
  grep -Fx 'ASHLEY_WIDE_HOST_PASS checks=74962 activePlans=108 offPlans=52 samples=13068 terminalCycles=1000' "$work/host.log"
  "$swift" -frontend -parse -swift-version 5 "${files[@]}" "$here/tests/WideLensGPUChecks.swift" "$here/tests/WideLensGeometryChecks.swift"
  echo 'ASHLEY_WIDE_HOST_SOURCE_PASS metalRuntime=false currentProductChanged=false'
  ;;
apple)
  sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
  xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$sdk" -parse-as-library -swift-version 5 -module-cache-path "$work/ios-modules" -O -whole-module-optimization -emit-object "${files[@]}" -o "$work/ios.o"
  file "$work/ios.o" | tee "$work/object.log"
  grep -E 'Mach-O 64-bit object arm64' "$work/object.log"
  xcrun --sdk iphoneos metal -c "$here/NativeWideLens.metal" -o "$work/ios.air"
  xcrun --sdk iphoneos metallib "$work/ios.air" -o "$work/ios.metallib"
  test -s "$work/ios.metallib"
  echo 'ASHLEY_WIDE_IPHONEOS_OBJECT_PASS actualMetallib=true linked=false'
  xcrun --sdk macosx metal -c "$here/NativeWideLens.metal" -o "$work/mac.air"
  xcrun --sdk macosx metal -c "$here/tests/WideLensSceneFixture.metal" -o "$work/scene.air"
  xcrun --sdk macosx metallib "$work/mac.air" "$work/scene.air" -o "$work/mac.metallib"
  xcrun --sdk macosx swiftc -parse-as-library -swift-version 5 -module-cache-path "$work/mac-modules" "${files[@]}" "$here/tests/WideLensGPUChecks.swift" "$here/tests/WideLensGeometryChecks.swift" -o "$work/gpu"
  "$work/gpu" "$work/oracle.json" "$work/mac.metallib" | tee "$work/gpu.log"
  grep -E '^ASHLEY_WIDE_SCENE_METAL_PASS frames=12 extraVisible=[1-9][0-9]* labels=[1-9][0-9]* maxLabelError=.* blackEdges=0 offDirect=true actualWorld=false actualDisplay=false$' "$work/gpu.log"
  grep -E '^ASHLEY_WIDE_METAL_PASS device=.* pixels=102400 changed=[1-9][0-9]* maxLSB=[012] reuses=6 overlapRefusals=12 actualDisplay=false gameplay=false$' "$work/gpu.log"
  ;;
*) exit 2;;
esac
