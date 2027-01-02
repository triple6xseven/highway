#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);name=$1;base=$(realpath "$2");overlay=$(realpath "$3");source=$(realpath "$4");out=$5;dualLane=$(realpath "$6");academyLane=$(realpath "$7")
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards SoloDrift)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");else files+=("$base/$n.swift");fi;done
files+=("$overlay/Academy.swift")
for n in EmberPassRoute EmberRailContact EmberRouteData.generated GroundedEmberRide AuroraPassRoute AuroraRailContact AuroraRouteData.generated GroundedAuroraRide;do files+=("$overlay/$n.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE -D HIGHWAY_NATIVE_SWITCHBACK_SOURCE -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_AURORA_ROUTE)
if [[ "$name" == Academy ]];then witness="$academyLane/AcademyOwnerChecks.swift";args=("$source");else witness="$dualLane/${name}Checks.swift";args=("$source/geometry/oracle.json" "$source/drive.json" "$source/rail-drive.json" "$source/flight-negative.json");fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$witness" -o "$out/control-check"
"$out/control-check" "${args[@]}" | tee "$out/host-results.txt"
