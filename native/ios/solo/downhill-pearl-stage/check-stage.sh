#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");drive=$(realpath "$2");out=$3
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SaffronPassRoute SaffronRouteData.generated SaffronRailContact GroundedSaffronRide FoxfirePassRoute FoxfireRouteData.generated FoxfireRailContact GroundedFoxfireRide PearlPassRoute PearlRouteData.generated PearlRailContact GroundedPearlRide NativeDownhillPracticeRoute NativeDownhillPreparation NativeModeSwitchOwner NativeSoloLaunchCatalog NativeSoloLaunchSource.generated NativeSoloLaunchGate NativeSoloEditionMenuPublication SliceAsset GroundedRideFrameAdapter LandscapeArrowInput LandscapeArrowData.generated NativeOriginalThumbInput ArrowSurfaceLayout NativeSoloSettings NativeSoloCameraCatalogue.generated GroundedZxcSportLab SaffronRoadRibbon PearlRenderDomain PearlRuntimePackets)
files=();for n in "${names[@]}";do files+=("$stage/$n.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_SAFFRON_ROUTE -D HIGHWAY_NATIVE_FOXFIRE_ROUTE -D HIGHWAY_NATIVE_PEARL_ROUTE -D HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER)
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$here/PearlStageChecks.swift" -o "$out/stage-check"
"$out/stage-check" "$drive" | tee "$out/host-results.txt"
