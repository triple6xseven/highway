#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);base=$(realpath "$1");overlay=$(realpath "$2");source=$(realpath "$3");out=$4;priorSource=$(realpath "$5");priorLane=$(realpath "$6");rigidSource=$(realpath "$7");rigidLane=$(realpath "$8")
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards)
files=();for n in "${names[@]}";do if [[ -f "$overlay/$n.swift" ]];then files+=("$overlay/$n.swift");else files+=("$base/$n.swift");fi;done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE)
if [[ $(uname -s) == Darwin ]];then xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateHighwayPrefix "${files[@]}" -o "$out/PrivateHighwayPrefix.swiftmodule";echo FREE_RIDE_IPHONEOS_SUBSET_TYPECHECK_PASS;fi
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/HighwayPartialRampRideChecks.swift" -o "$out/free-ride-ramp-check"
# Full source wrap/smooth experiments failed locally under the unchanged
# predeclared profile. DO NOT run them as qualified full candidates. Explicit
# accepted full cases (one is an actual strict-bounded oblique refusal) and
# separately labelled last-valid prefixes only. No hidden threshold change.
for name in ramp-exposed-steady ramp-unseen-shoulder ramp-unseen-high ramp-unseen-oblique-negative bounded-known-failures;do
 "$out/free-ride-ramp-check" "$source" "$name" | tee "$out/$name-results.txt"
done
# Preserve current exact prior strict Highway witness and the four prior
# full rigid rides. Former r4 refusal2638 is intentionally superseded only
# by the actual exposed source tape, whose complete old raw prefix matches.
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$priorLane/HighwaySourceRideChecks.swift" -o "$out/free-ride-prior-strict-check"
"$out/free-ride-prior-strict-check" "$priorSource" strict | tee "$out/prior-strict-results.txt"
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$rigidLane/HighwayRigidRideChecks.swift" -o "$out/free-ride-prior-rigid-check"
for name in exposed-throttle-extended exposed-swept-extended exposed-source-negative-extended rigid-fresh-steer;do
 "$out/free-ride-prior-rigid-check" "$rigidSource" "$name" | tee "$out/prior-$name-results.txt"
done
