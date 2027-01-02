#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");src=$(realpath "$2");pair=$(realpath "$3");salt=$(realpath "$4");ember=$(realpath "$5");pairControls=$(realpath "$6");saltControls=$(realpath "$7");emberControls=$(realpath "$8");out=$9
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
python3 -B "$here/verify-source-pins.py" "$src"
python3 -B "$here/derive-parent-controls.py" "$pairControls" "$saltControls" "$emberControls" "$out"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated)
files=();for n in "${names[@]}";do [[ -f "$selected/$n.swift" ]];files+=("$selected/$n.swift");done
[[ ${#files[@]} == 33 ]]
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE)
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$here/TripleChecks.swift" "$out/PairParentControls.swift" "$out/SaltglassParentControls.swift" "$out/EmberCompatibilityChecks.swift" -o "$out/check"
if command -v stdbuf >/dev/null;then launcher=(stdbuf -oL);else launcher=();fi
"${launcher[@]}" "$out/check" "$src" "$pair" "$salt" "$ember" | tee "$out/host-results.txt"
"${launcher[@]}" "$out/check" --aggressive-diagnostic "$pair" | tee "$out/aggressive-results.txt"
