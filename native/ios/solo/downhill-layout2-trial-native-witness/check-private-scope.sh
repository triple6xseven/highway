#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");out=$2;parentScope=$(realpath "$3")
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloPassJudge NativeSoloTougeChallenge NativePracticePBOwner SoloDrift NativeDownhillTrialRun SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated BasslineRouteData.generated NativeLayout2TrialWitnessAdmission)
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_MOUNTAIN_TRIALS -D HIGHWAY_NATIVE_PRACTICE_PB -D HIGHWAY_NATIVE_ATTACK_GHOST -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_BASSLINE_ROUTE -D HIGHWAY_NATIVE_EMBER_UPRIGHT -D HIGHWAY_NATIVE_EMBER_PURE_ROLL)
files=();for name in "${names[@]}";do [[ -f "$selected/$name.swift" ]];files+=("$selected/$name.swift");done
[[ ${#files[@]} == 42 ]]
"${SWIFTC:-swiftc}" -Onone "${flags[@]}" -D HIGHWAY_PRIVATE_LAYOUT2_TRIAL_QUALIFICATION -module-cache-path "$out/cache" "${files[@]}" "$here/PrivateScopeChecks.swift" -o "$out/private-check"
"$out/private-check" | tee "$out/private-result.txt"
"${SWIFTC:-swiftc}" -Onone "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$parentScope" -o "$out/default-check"
"$out/default-check" | tee "$out/default-result.txt"
