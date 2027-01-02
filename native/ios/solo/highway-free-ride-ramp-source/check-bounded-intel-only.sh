#!/usr/bin/env bash
set -euo pipefail
[[ $(uname -s) == Darwin && $(uname -m) == x86_64 ]] || { echo 'actual Intel macOS required for this targeted after-failure proof';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);base=$(realpath "$1");overlay=$(realpath "$2");source=$(realpath "$3");out=$4
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");else files+=("$base/$n.swift");fi;done
# Exact same compile flags and selected graph as check-r5.sh, only the one
# changed witness and one bounded invocation. Old #101 Intel SDK and four
# admitted cases are observed earlier; later old Intel controls never ran.
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE -module-cache-path "$out/host-cache" "${files[@]}" "$here/HighwayPartialRampRideChecks.swift" -o "$out/free-ride-ramp-check"
"$out/free-ride-ramp-check" "$source" bounded-known-failures | tee "$out/bounded-known-failures-results.txt"
grep -qF 'FREE_RIDE_RAMP_SOURCE_RIDE_PASS ramp-unseen-wrap committed 2362 ' "$out/bounded-known-failures-results.txt"
grep -qF 'FREE_RIDE_RAMP_SOURCE_RIDE_PASS ramp-unseen-smooth committed 2365 ' "$out/bounded-known-failures-results.txt"
grep -qF 'FREE_RIDE_NATIVE_PARTIAL_RAMP_PROOF 4727 ' "$out/bounded-known-failures-results.txt"
echo FREE_RIDE_EXACT_INTEL_BOUNDED_PREFIX_TARGET_ONLY_PASS_NO_FULL_REGRESSION_CLAIM
