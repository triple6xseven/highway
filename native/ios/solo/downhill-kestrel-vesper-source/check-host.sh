#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");source=$(realpath "$2");saltSource=$(realpath "$3");ember=$(realpath "$4");out=$5
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose-pair.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated)
files=();for n in "${names[@]}";do [[ -f "$selected/$n.swift" ]]; files+=("$selected/$n.swift");done
[[ ${#files[@]} == 30 ]]
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE)
salt="$here/../downhill-saltglass-source";dual="$here/../downhill-ember-aurora-source"
python3 -B "$here/derive-saltglass-control.py" "${PAIR_SALTGLASS_CHECKS:-$salt/SaltglassChecks.swift}" "$out/SaltglassParentControls.swift"
python3 -B "${PAIR_EMBER_DERIVER:-$salt/derive-ember-control.py}" "${PAIR_EMBER_CHECKS:-$dual/EmberChecks.swift}" "$out/EmberCompatibilityChecks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/PairChecks.swift" "$out/SaltglassParentControls.swift" "$out/EmberCompatibilityChecks.swift" -o "$out/pair-check"
ulimit -c 0
stdbuf -oL "$out/pair-check" "$source" "$saltSource" "$ember" | tee "$out/host-results.txt"
stdbuf -oL "$out/pair-check" --aggressive-diagnostic "$source" | tee "$out/aggressive-diagnostic.txt"
