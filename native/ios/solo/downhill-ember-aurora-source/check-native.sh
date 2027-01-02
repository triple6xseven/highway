#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);name=$1;flag=$(printf %s "$name" | tr "[:lower:]" "[:upper:]");base=$(realpath "$2");candidate=$(realpath "$3");source=$(realpath "$4");out=$5
[[ "$name" == Ember || "$name" == Aurora ]];[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
common=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide)
files=();for name2 in "${common[@]}";do files+=("$base/$name2.swift");done
for name2 in GroundedPassSession "Grounded${name}Ride" "${name}PassRoute" "${name}RailContact" "${name}RouteData.generated";do files+=("$candidate/$name2.swift");done
flags=(-swift-version 5 -parse-as-library -D "HIGHWAY_NATIVE_${flag}_ROUTE")
if [[ $(uname -s) == Darwin ]];then xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name "Private${name}Qualification" "${files[@]}" -o "$out/Private${name}Qualification.swiftmodule";echo "${flag}_IPHONEOS_SUBSET_TYPECHECK_PASS";fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/${name}Checks.swift" -o "$out/route-check"
"$out/route-check" "$source/geometry/oracle.json" "$source/drive.json" "$source/rail-drive.json" "$source/flight-negative.json" | tee "$out/host-results.txt"
