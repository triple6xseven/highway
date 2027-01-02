#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");source=$(realpath "$2");complexOriginal=$(realpath "$3");out=$4
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/compose.py" --verify "$selected"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated OrbitalRouteData.generated OrbitalBankedRoute EclipseRouteData.generated EclipseDividedRoute NativeSoloPassJudge NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloPassFilm NativeSoloRecordStore NativeSoloTougeChallenge GroundedOrbitalRide GroundedEclipseRide NativeComplexPracticeFilm)
files=();for name in "${names[@]}";do [[ -f "$selected/$name.swift" ]];files+=("$selected/$name.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_ORBITAL_GROUNDED -D HIGHWAY_NATIVE_ECLIPSE_GROUNDED -D HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION -D HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM)
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$here/ComplexPracticeFilmChecks.swift" -o "$out/check"
ulimit -c 0
stdbuf -oL "$out/check" "$source" "$complexOriginal/orbital-actual-flight-roll.json" "$out/captured" | tee "$out/results.log"
