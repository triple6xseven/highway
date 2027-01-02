#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");physical=$(realpath "$2");oracle=$(realpath "$3");out=$(realpath -m "$4")
[[ $(uname -s) == Linux && ! -e "$out" && "$out/" != "$selected/"* ]]
python3 -B "$here/verify-selected.py" "$selected"
python3 -B "$here/verify-physical-fixtures.py" "$physical"
printf '%s  %s\n' e40b984f0ab7acf2308ad968b9b692310cc73da285c468911901c2658d86919f "$oracle" ce21449f0245f08a924b5e7b50459312d38c6f33d345aeead648758c7b2f2b8d "$physical/MANIFEST.json" | sha256sum -c -
mkdir -p "$out"
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloDrift Academy SoloHighwayRoute SoloHighwaySceneryPlan SoloHighwayLifePlan SoloHighwayTraffic SoloHighwaySceneryAssets NativeAcademyRenderDomain)
files=();for n in "${names[@]}";do files+=("$selected/$n.swift");done
"${SWIFTC:-swiftc}" --version | tee "$out/compiler.txt"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_SWITCHBACK_SOURCE -module-cache-path "$out/cache" "${files[@]}" "$here/AcademyRenderDomainChecks.swift" -o "$out/check"
"$out/check" "$physical" "$oracle" | tee "$out/host-results.txt"
