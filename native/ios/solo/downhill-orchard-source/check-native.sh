#!/usr/bin/env bash
# Exact source graph, generated private Orchard leaves, original independent oracles.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
base=$(realpath "$1"); candidate=$(realpath "$2"); geometry=$(realpath "$3"); drive=$(realpath "$4"); rail=$(realpath "$5"); flight=$(realpath "$6"); out=$7
[[ ! -e "$out" ]]; mkdir -p "$out"; out=$(realpath "$out")
common=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide)
files=();for name in "${common[@]}";do files+=("$base/$name.swift");done
for name in GroundedPassSession GroundedOrchardRide OrchardPassRoute OrchardRailContact OrchardRouteData.generated;do files+=("$candidate/$name.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_ORCHARD_ROUTE)
if [[ $(uname -s) == Darwin ]];then
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateOrchardQualification "${files[@]}" -o "$out/PrivateOrchardQualification.swiftmodule"
    echo ORCHARD_IPHONEOS_SUBSET_TYPECHECK_PASS
fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/OrchardChecks.swift" -o "$out/orchard-check"
"$out/orchard-check" "$geometry" "$drive" "$rail" "$flight" | tee "$out/host-results.txt"
