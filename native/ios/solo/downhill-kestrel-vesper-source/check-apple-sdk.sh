#!/usr/bin/env bash
# Separate iPhoneOS SDK check, not a Metal/Stage link or device observation.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");out=$2
[[ $(uname -s) == Darwin && ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose-pair.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated)
files=();for name in "${names[@]}";do [[ -f "$selected/$name.swift" ]];files+=("$selected/$name.swift");done
[[ ${#files[@]} == 30 ]]
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos swiftc --version | tee "$out/swift-version.txt"
xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$sdk" -swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateKestrelVesperQualification "${files[@]}" -o "$out/PrivateKestrelVesperQualification.swiftmodule"
[[ -s "$out/PrivateKestrelVesperQualification.swiftmodule" ]]
echo 'PAIR_IPHONEOS_SUBSET_TYPECHECK_PASS files=30 target=arm64-apple-ios16.0 noStage=true productActivation=false' | tee "$out/result.txt"
