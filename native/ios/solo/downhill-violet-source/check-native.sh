#!/usr/bin/env bash
# Exact source graph, generated private Violet leaves, original independent oracles.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
base=$(realpath "$1"); candidate=$(realpath "$2"); geometry=$(realpath "$3"); drive=$(realpath "$4"); rail=$(realpath "$5"); out=$6
[[ ! -e "$out" ]]; mkdir -p "$out"; out=$(realpath "$out")
common=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide)
files=();for name in "${common[@]}";do files+=("$base/$name.swift");done
for name in GroundedPassSession GroundedVioletRide VioletPassRoute VioletRailContact VioletRouteData.generated;do files+=("$candidate/$name.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_VIOLET_ROUTE -D HIGHWAY_NATIVE_VIOLET_UPRIGHT)
if [[ $(uname -s) == Darwin ]];then
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateVioletQualification "${files[@]}" -o "$out/PrivateVioletQualification.swiftmodule"
    echo VIOLET_IPHONEOS_SUBSET_TYPECHECK_PASS
fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/VioletChecks.swift" -o "$out/violet-check"
"$out/violet-check" "$geometry" "$drive" "$rail" | tee "$out/host-results.txt"
