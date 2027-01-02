#!/usr/bin/env bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple SDK/Metal required; private source host is not a GPU substitute';exit 2; }
diag=$(cd "$(dirname "$0")"&&pwd);here="$(dirname "$diag")/highway-free-ride-full-render-source";repo=$(realpath "$1");base=$(realpath "$2");overlay=$(realpath "$3");r4=$(realpath "$4");source=$(realpath "$5");out=$6;mkdir "$out";out=$(realpath "$out");old="$repo/native/ios/solo/highway-free-ride-visual-source";mip="$repo/native/ios/solo/highway-free-ride-visual-mip-source"
python3 -B "$here/verify-full-source.py" "$here" "$source"
sha(){ shasum -a 256 "$1" | awk '{print $1}'; }
# Reuse actual old exact visual source owners; one selected stock owner gets
# only the original local close-hero detail patch, never two class owners.
[[ $(sha "$old/NativeOriginalHighwayChase.swift") == 3cde45e067111dee7e10dee638ffafc1fb3d2f0b061dc40f1bf1b45edb35a477 && $(sha "$old/NativeHighwayVisualDomain.swift") == 321d76126109ba593584b714573dcded6b331b95abc185be6afff003a412f4c0 && $(sha "$old/NativeHighwayWideRoadFrame.swift") == 34dd0fda7023c20ee328527dd410c29e02769901ba1fba3893fde31c1d5347d9 && $(sha "$old/NativeHighwayHorizonVisual.swift") == 9a9557378a97b6ed685956f6c11cc3cc98e3aab05b302cf3c901916faf0cda40 && $(sha "$old/NativeHighwayStockVisual.swift") == 3b7551fc8deb162b2785dd7c27b548043204cb1afc110fe79ff4358801893f12 && $(sha "$mip/OriginalHighwayAsphaltMipChain.swift") == dd240b93898dc0445193aa97573b07da336d2309df56c3a1c8a35c1a653d0217 ]]
cp "$old/NativeHighwayStockVisual.swift" "$out/NativeHighwayStockVisual.swift";patch --fuzz=0 "$out/NativeHighwayStockVisual.swift" "$here/NativeHighwayStockVisual.close.patch";[[ $(sha "$out/NativeHighwayStockVisual.swift") == 2c2d3e6f7ae5ca3be38dc1146ba166c91ce580e575d164a5077ec1fb2f041b08 ]]
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards SoloHighwaySceneryPlan SoloHighwayLifePlan SoloHighwaySceneryAssets)
files=();for name in "${names[@]}";do if [[ -f "$overlay/$name.swift" ]];then files+=("$overlay/$name.swift");else files+=("$base/$name.swift");fi;done
visual=("$old/NativeOriginalHighwayChase.swift" "$old/NativeHighwayVisualDomain.swift" "$out/NativeHighwayStockVisual.swift" "$old/NativeHighwayWideRoadFrame.swift" "$old/NativeHighwayHorizonVisual.swift" "$here/NativeHighwayFullVisualFrame.swift" "$here/NativeHighwayLiteralShaderABI.swift")
# Only current exact original renderer copied to private proof output.
[[ $(sha "$here/NativeHighwayLiteralSceneMetal.swift") == b3885fd73527bd834273f74c9a6304a7fe11fbfedaf7c4b218cb6c9c20810702 ]]
cp "$here/NativeHighwayLiteralSceneMetal.swift" "$out/NativeHighwayLiteralSceneMetal.swift"
patch --fuzz=0 "$out/NativeHighwayLiteralSceneMetal.swift" "$diag/NativeHighwayLiteralSceneMetal.selection.patch"
[[ $(sha "$out/NativeHighwayLiteralSceneMetal.swift") == b8e93b916bd1450ea8258348e6f920d258bedcc202a16cc5f946b1c819e96eef ]]
render=("$base/FleetStockResources.swift" "$base/FleetStockMetal.swift" "$mip/OriginalHighwayAsphaltMipChain.swift" "$out/NativeHighwayLiteralSceneMetal.swift")
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE)
# Existing exact failed #116 already completed its native host scene,
# literal ABI and iPhoneOS SDK; this diagnostic does not rerun or relabel them.
stock="$source/close-stock-source-r1";plaza="$source/PLAZA-DESCRIPTORS.json";sc="$source/full-scene-source-r4";chase="$source/ORIGINAL-FULL-NORMAL-CHASE.json";catalog="$source/static-msl/METAL-SOURCE-RECEIPT.json";packed="$source/packed-scene-r1";horizon="$source/full-horizon-source-r1"
# No old binary was retained: rebuild same authenticated 96 Mac shader
# stages; skip all source generation, iPhone SDK and 54-frame host/GPU reruns.
mkdir "$out/mac-air";mac=();while IFS= read -r f;do name="$(basename "$(dirname "$f")")-$(basename "$f" .metal)";m="$out/mac-air/$name.air";xcrun --sdk macosx metal -fno-fast-math -c "$f" -o "$m";mac+=("$m");done < <(find "$source/static-msl" -mindepth 2 -name '*.metal' -type f | LC_ALL=C sort)
[[ ${#mac[@]} == 96 ]];xcrun --sdk macosx metallib "${mac[@]}" -o "$out/full-original.mac.metallib"
xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/mac-cache" -D HIGHWAY_LITERAL_METAL_PROOF "${files[@]}" "${visual[@]}" "${render[@]}" "$here/HighwayFullSceneFixtureDriver.swift" "$diag/HighwayFullGPUCommandDiagnostic.swift" -o "$out/HighwayFullGPUCommandDiagnostic"
"$out/HighwayFullGPUCommandDiagnostic" "$sc" "$stock" "$chase" "$r4" "$plaza" "$packed" "$horizon" "$source/full-disjoint-texture-mips-r1" "$source/existing-resources/FleetStockV1" "$catalog" "$source/full-source-egl-r1" "$out/full-original.mac.metallib" "$out/readback" | tee "$out/first-frame-gpu-diagnostic.txt"
grep -qF 'diagnosticOnly=true' "$out/first-frame-gpu-diagnostic.txt"
test -s "$out/readback/APPLE-FIRST-FULL-GPU-COMMAND-DIAGNOSTIC.json"
