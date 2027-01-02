#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");source=$(realpath "$2");out=$3;kind=${4:-trial}
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated OrbitalRouteData.generated OrbitalBankedRoute GroundedOrbitalRide EclipseRouteData.generated EclipseDividedRoute GroundedEclipseRide SoloDrift NativeSoloPassJudge NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloTougeChallenge NativeSoloPassFilm)
files=();for name in "${names[@]}";do files+=("$selected/$name.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_ORBITAL_GROUNDED -D HIGHWAY_NATIVE_ECLIPSE_GROUNDED)
case "$kind" in trial)witness=ComplexTrialCheck;flags+=(-D HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION);;replay)witness=ComplexReplayChecks;flags+=(-D HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION);;scope-private)witness=ScopeCheck;flags+=(-D HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION);;scope-legacy)witness=ScopeCheck;;*)exit 2;;esac
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$here/$witness.swift" -o "$out/check"
ulimit -c 0
stdbuf -oL "$out/check" "$source/orbital-r2" "$source/eclipse-r2" | tee "$out/results.log"
