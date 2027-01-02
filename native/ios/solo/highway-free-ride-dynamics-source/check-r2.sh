#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);base=$(realpath "$1");overlay=$(realpath "$2");source=$(realpath "$3");out=$4
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");else files+=("$base/$n.swift");fi;done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE)
if [[ $(uname -s) == Darwin ]];then xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateHighwayPrefix "${files[@]}" -o "$out/PrivateHighwayPrefix.swiftmodule";echo FREE_RIDE_IPHONEOS_SUBSET_TYPECHECK_PASS;fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/HighwaySourceRideChecks.swift" -o "$out/free-ride-source-check"
"$out/free-ride-source-check" "$source" strict | tee "$out/strict-results.txt"
"$out/free-ride-source-check" "$source" diagnostic | tee "$out/diagnostic-results.txt"
"$out/free-ride-source-check" "$source" force-profile | tee "$out/force-profile-results.txt"
"$out/free-ride-source-check" "$source" holdout-bounded | tee "$out/holdout-bounded-results.txt"
