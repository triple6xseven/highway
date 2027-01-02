#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");overlay=$(realpath "$2");source=$(realpath "$3");rough=$(realpath "$4");earth=$(realpath "$5");out=$6
[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/materialize-metal.py" "$source" "$here/ComplexMountainSceneBase.metal" "$out/ComplexMountainScene.metal"
echo "8aa3b4b3c26351da5950b6c783d11ab4b52a9fbf66c348dab168f525e58dd9f1  $out/ComplexMountainScene.metal" | shasum -a 256 -c
xcrun --sdk macosx metal -c "$out/ComplexMountainScene.metal" -o "$out/ComplexMountainScene.air"
xcrun --sdk macosx metallib "$out/ComplexMountainScene.air" -o "$out/ComplexMountainScene.metallib"
xcrun --sdk iphoneos metal -c -mios-version-min=16.0 "$out/ComplexMountainScene.metal" -o "$out/ComplexMountainScene-ios.air"
xcrun --sdk iphoneos metallib "$out/ComplexMountainScene-ios.air" -o "$out/ComplexMountainScene-ios.metallib"
echo 'COMPLEX_ACTUAL_IPHONEOS_METAL_COMPILE_PASS'
python3 -B - "$stage" "$out" <<'PYCODE'
from pathlib import Path
import sys
p,o=map(Path,sys.argv[1:]);m=(p/'NativeRendererMath.swift').read_text().split('// A deterministic monotonic presentation clock;')[0];c=(p/'CanyonSceneryData.swift').read_text().split('private struct CanyonManifest:')[0];assert 'static func chase' in m and 'struct CanyonBodyWindow' in c;(o/'ExactNativeRendererMath.swift').write_text(m);(o/'ExactCanyonCulling.swift').write_text(c)
PYCODE
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated OrbitalRouteData.generated OrbitalBankedRoute GroundedOrbitalRide EclipseRouteData.generated EclipseDividedRoute GroundedEclipseRide)
files=();for name in "${names[@]}";do files+=("$stage/$name.swift");done
for name in ComplexMountainVisualGeometry ComplexMountainSceneData ComplexMountainRuntimeSceneRenderer;do files+=("$overlay/$name.swift");done
files+=("$out/ExactNativeRendererMath.swift" "$out/ExactCanyonCulling.swift")
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_ORBITAL_GROUNDED -D HIGHWAY_NATIVE_ECLIPSE_GROUNDED -D HIGHWAY_NATIVE_COMPLEX_MOUNTAIN_VISUAL)
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -emit-module -module-name PrivateComplexMountainMetal "${files[@]}" -o "$out/PrivateComplexMountainMetal.swiftmodule"
echo 'COMPLEX_ACTUAL_IPHONEOS_SWIFT_COMPONENT_PASS'
xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" "${files[@]}" "$here/ComplexMountainMetalChecks.swift" -o "$out/complex-metal-check"
"$out/complex-metal-check" "$source" "$rough" "$earth" "$out/ComplexMountainScene.metallib" "$out/readback" | tee "$out/gpu-result.txt"
