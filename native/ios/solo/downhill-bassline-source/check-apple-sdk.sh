#!/usr/bin/env bash
# Exact selected mechanical + guarded Trial/PB/ghost scope; no Stage/Metal or app link.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");out=$2
[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloPassJudge NativeSoloTougeChallenge NativePracticePBOwner SoloDrift NativeDownhillTrialRun SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated BasslineRouteData.generated)
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_MOUNTAIN_TRIALS -D HIGHWAY_NATIVE_PRACTICE_PB -D HIGHWAY_NATIVE_ATTACK_GHOST -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_BASSLINE_ROUTE -D HIGHWAY_NATIVE_EMBER_UPRIGHT -D HIGHWAY_NATIVE_EMBER_PURE_ROLL)
files=();for name in "${names[@]}";do [[ -f "$selected/$name.swift" ]];files+=("$selected/$name.swift");done
[[ ${#files[@]} == 41 ]]
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos swiftc --version | tee "$out/swift-version.txt"
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$sdk" "${flags[@]}" -module-cache-path "$out/cache" -emit-module -module-name PrivateBasslineCorridorQualification "${files[@]}" -o "$out/PrivateBasslineCorridorQualification.swiftmodule"
[[ -s "$out/PrivateBasslineCorridorQualification.swiftmodule" ]]
echo 'BASSLINE_IPHONEOS_SUBSET_TYPECHECK_PASS files=41 target=arm64-apple-ios16.0 mixedScope=true noStage=true newFlightAuthority=false productActivation=false' | tee "$out/result.txt"
