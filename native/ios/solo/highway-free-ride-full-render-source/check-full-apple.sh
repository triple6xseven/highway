#!/usr/bin/env bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple SDK/Metal required; private source host is not a GPU substitute';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");base=$(realpath "$2");overlay=$(realpath "$3");r4=$(realpath "$4");source=$(realpath "$5");out=$6;mkdir "$out";out=$(realpath "$out");old="$repo/native/ios/solo/highway-free-ride-visual-source";mip="$repo/native/ios/solo/highway-free-ride-visual-mip-source"
python3 -B "$here/verify-full-source.py" "$here" "$source"
sha(){ shasum -a 256 "$1" | awk '{print $1}'; }
# Reuse actual old exact visual source owners; one selected stock owner gets
# only the original local close-hero detail patch, never two class owners.
[[ $(sha "$old/NativeOriginalHighwayChase.swift") == 3cde45e067111dee7e10dee638ffafc1fb3d2f0b061dc40f1bf1b45edb35a477 && $(sha "$old/NativeHighwayVisualDomain.swift") == 321d76126109ba593584b714573dcded6b331b95abc185be6afff003a412f4c0 && $(sha "$old/NativeHighwayWideRoadFrame.swift") == 34dd0fda7023c20ee328527dd410c29e02769901ba1fba3893fde31c1d5347d9 && $(sha "$old/NativeHighwayHorizonVisual.swift") == 9a9557378a97b6ed685956f6c11cc3cc98e3aab05b302cf3c901916faf0cda40 && $(sha "$old/NativeHighwayStockVisual.swift") == 3b7551fc8deb162b2785dd7c27b548043204cb1afc110fe79ff4358801893f12 && $(sha "$mip/OriginalHighwayAsphaltMipChain.swift") == dd240b93898dc0445193aa97573b07da336d2309df56c3a1c8a35c1a653d0217 ]]
cp "$old/NativeHighwayStockVisual.swift" "$out/NativeHighwayStockVisual.swift";patch --fuzz=0 "$out/NativeHighwayStockVisual.swift" "$here/NativeHighwayStockVisual.close.patch";[[ $(sha "$out/NativeHighwayStockVisual.swift") == 2c2d3e6f7ae5ca3be38dc1146ba166c91ce580e575d164a5077ec1fb2f041b08 ]]
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards SoloHighwaySceneryPlan SoloHighwayLifePlan SoloHighwaySceneryAssets)
files=();for name in "${names[@]}";do if [[ -f "$overlay/$name.swift" ]];then files+=("$overlay/$name.swift");else files+=("$base/$name.swift");fi;done
visual=("$old/NativeOriginalHighwayChase.swift" "$old/NativeHighwayVisualDomain.swift" "$out/NativeHighwayStockVisual.swift" "$old/NativeHighwayWideRoadFrame.swift" "$old/NativeHighwayHorizonVisual.swift" "$here/NativeHighwayFullVisualFrame.swift" "$here/NativeHighwayLiteralShaderABI.swift")
render=("$base/FleetStockResources.swift" "$base/FleetStockMetal.swift" "$mip/OriginalHighwayAsphaltMipChain.swift" "$here/NativeHighwayLiteralSceneMetal.swift")
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE)
# Actual iPhoneOS SDK check of the very same private renderer, not Stage.
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/ios-cache" -emit-module -module-name PrivateHighwayFullLiteral "${files[@]}" "${visual[@]}" "${render[@]}" -o "$out/PrivateHighwayFullLiteral.swiftmodule"
echo FREE_RIDE_FULL_LITERAL_IPHONEOS_SUBSET_TYPECHECK_PASS_NO_STAGE | tee "$out/iphoneos-sdk.txt"
stock="$source/close-stock-source-r1";body="$stock/data/eb96fa8630d0899131b116bbf49363eab1f24f532a3f4648f946607f39755378.bin";wheel="$stock/data/e93fe5294141ddfd5897f3c0577561f9d06b7a940619a35523168e7b72ffb3ae.bin";plaza="$source/PLAZA-DESCRIPTORS.json";sc="$source/full-scene-source-r4";chase="$source/ORIGINAL-FULL-NORMAL-CHASE.json";catalog="$source/static-msl/METAL-SOURCE-RECEIPT.json";packed="$source/packed-scene-r1";horizon="$source/full-horizon-source-r1"
compile(){ local name=$1;shift;xcrun --sdk macosx swiftc -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/mac-cache" "${files[@]}" "${visual[@]}" "$here/HighwayFullSceneFixtureDriver.swift" "$@" "$here/$name.swift" -o "$out/$name"; }
compile HighwayFullSceneHostChecks
"$out/HighwayFullSceneHostChecks" "$sc" "$stock" "$chase" "$r4" "$plaza" "$(sha "$body")" "$(sha "$wheel")" "$(sha "$plaza")" | tee "$out/full-scene-host.txt"
compile HighwayLiteralABIHostChecks
"$out/HighwayLiteralABIHostChecks" "$sc" "$stock" "$chase" "$r4" "$plaza" "$(sha "$body")" "$(sha "$wheel")" "$(sha "$plaza")" "$catalog" "$packed/scenery.json" "$packed/extras.json" "$horizon/HORIZON.json" "$(sha "$catalog")" "$(sha "$packed/scenery.json")" "$(sha "$packed/extras.json")" | tee "$out/literal-abi-host.txt"
# Compile the authenticated literal original source MSL on both Apple SDKs.
mkdir "$out/mac-air" "$out/ios-air";mac=();ios=();while IFS= read -r f;do name="$(basename "$(dirname "$f")")-$(basename "$f" .metal)";m="$out/mac-air/$name.air";i="$out/ios-air/$name.air";xcrun --sdk macosx metal -fno-fast-math -c "$f" -o "$m";xcrun --sdk iphoneos metal -fno-fast-math -mios-version-min=16.0 -c "$f" -o "$i";mac+=("$m");ios+=("$i");done < <(find "$source/static-msl" -mindepth 2 -name '*.metal' -type f | LC_ALL=C sort)
[[ ${#mac[@]} == 96 && ${#ios[@]} == 96 ]];xcrun --sdk macosx metallib "${mac[@]}" -o "$out/full-original.mac.metallib";xcrun --sdk iphoneos metallib "${ios[@]}" -o "$out/full-original.ios.metallib"
echo FREE_RIDE_FULL_LITERAL_96_ORIGINAL_SHADER_STAGES_MAC_AND_IPHONEOS_COMPILED_NO_STAGE | tee "$out/metal-sdk.txt"
compile HighwayFullLiteralMetalChecks -D HIGHWAY_LITERAL_METAL_PROOF "${render[@]}"
"$out/HighwayFullLiteralMetalChecks" "$sc" "$stock" "$chase" "$r4" "$plaza" "$packed" "$horizon" "$source/full-disjoint-texture-mips-r1" "$source/existing-resources/FleetStockV1" "$catalog" "$source/full-source-egl-r1" "$out/full-original.mac.metallib" "$out/readback" | tee "$out/full-native-metal.txt"
