#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");prior=$(realpath "$2");overlay=$(realpath "$3");source=$(realpath "$4");ember=$(realpath "$5");out=$6
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");elif [[ -f "$prior/$n.swift" ]];then files+=("$prior/$n.swift");else files+=("$stage/$n.swift");fi;done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE)
(cd "$source" && sha256sum -c "$here/SOURCE-PINS.txt")
(cd "$ember" && sha256sum -c "$here/EMBER-CONTROL-PINS.txt")
python3 -B "$here/derive-ember-control.py" "${SALTGLASS_PRIOR_EMBER_CHECKS:-$here/../downhill-ember-aurora-source/EmberChecks.swift}" "$out/EmberCompatibilityChecks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/SaltglassChecks.swift" "$out/EmberCompatibilityChecks.swift" -o "$out/route-check"
"$out/route-check" "$source" "$ember" | tee "$out/host-results.txt"
