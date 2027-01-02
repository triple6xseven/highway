#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");overlay=$(realpath "$2");source=$(realpath "$3");control=$(realpath "$4");out=$5;orbitalLane=$(realpath "$6")
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated OrbitalRouteData.generated OrbitalBankedRoute GroundedOrbitalRide EclipseRouteData.generated EclipseDividedRoute GroundedEclipseRide)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");else files+=("$stage/$n.swift");fi;done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_ORBITAL_GROUNDED -D HIGHWAY_NATIVE_ECLIPSE_GROUNDED)
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$orbitalLane/OrbitalGroundedChecks.swift" "$control" -o "$out/orbital-check"
ulimit -c 0
stdbuf -oL "$out/orbital-check" "$source" | tee "$out/host-results.txt"
