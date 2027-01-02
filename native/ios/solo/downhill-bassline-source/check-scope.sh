#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");out=$2
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloPassJudge NativeSoloTougeChallenge NativePracticePBOwner SoloDrift NativeDownhillTrialRun SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated BasslineRouteData.generated)
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_MOUNTAIN_TRIALS -D HIGHWAY_NATIVE_PRACTICE_PB -D HIGHWAY_NATIVE_ATTACK_GHOST -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_BASSLINE_ROUTE -D HIGHWAY_NATIVE_EMBER_UPRIGHT -D HIGHWAY_NATIVE_EMBER_PURE_ROLL)
files=();for n in "${names[@]}";do [[ -f "$selected/$n.swift" ]];files+=("$selected/$n.swift");done
[[ ${#files[@]} == 41 ]]
"${SWIFTC:-swiftc}" -Onone "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$here/ScopeChecks.swift" -o "$out/check"
"$out/check" | tee "$out/result.txt"
