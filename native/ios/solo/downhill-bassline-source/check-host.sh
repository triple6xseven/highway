#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");src=$(realpath "$2");triple=$(realpath "$3");pair=$(realpath "$4");salt=$(realpath "$5");ember=$(realpath "$6");tripleControls=$(realpath "$7");pairControls=$(realpath "$8");saltControls=$(realpath "$9");emberControls=$(realpath "${10}");out=${11}
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
python3 -B "$here/verify-source-pins.py" "$src"
python3 -B "$here/derive-parent-controls.py" "$tripleControls" "$pairControls" "$saltControls" "$emberControls" "$out"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated BasslineRouteData.generated)
files=();for n in "${names[@]}";do [[ -f "$selected/$n.swift" ]];files+=("$selected/$n.swift");done
[[ ${#files[@]} == 34 ]]
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_BASSLINE_ROUTE)
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$here/BasslineChecks.swift" "$out/TripleParentControls.swift" "$out/PairParentControls.swift" "$out/SaltglassParentControls.swift" "$out/EmberCompatibilityChecks.swift" -o "$out/check"
if command -v stdbuf >/dev/null;then launcher=(stdbuf -oL);else launcher=();fi
ulimit -c 0
"${launcher[@]}" "$out/check" "$src" "$triple" "$pair" "$salt" "$ember" | tee "$out/host-results.txt"
"${launcher[@]}" "$out/check" --aggressive-diagnostic "$pair" | tee "$out/aggressive-results.txt"
