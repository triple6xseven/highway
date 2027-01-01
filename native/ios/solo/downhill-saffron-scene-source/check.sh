#!/usr/bin/env bash
# check.sh SOURCE_OWNER_REPO EXACT_BUILD60_COMBINED_GRAPH THREE_NODE_MODULES FROZEN_SAFFRON_PREVIOUS_OUTPUT NEW_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);r=$(realpath "$1");g=$(realpath "$2");modules=$(realpath "$3");prior=$(realpath "$4");out=$5
[[ ! -e "$out" && $(node --version) == v24.24.0 ]]
old="$r/native/ios/renderer/scenery/full"
mkdir "$out";out=$(realpath "$out")
node "$here/export-scene.mjs" "$r" "$modules" "$prior/ride-oracle.json" "$old/CanyonFullScenery.json" "$old/CanyonFullScenery.bin" "$out/scene" | tee "$out/source.log"
python3 -B "$here/verify-resources.py" "$out/scene" "$old/CanyonFullScenery.json" "$old/CanyonFullScenery.bin" |tee "$out/negative.log"
for f in SaffronFullScenery.json SaffronRibbonPlan.json SaffronSourceAppearance.json scene-receipt.json;do cmp "$here/$f" "$out/scene/$f";done
python3 -B "$here/prepare-frame.py" "$r" "$g" "$prior/route" "$prior/ride" "$out/frame"
swift="${SWIFTC:-swiftc}"
"$swift" -O -swift-version 5 -parse-as-library "$g/PassReferenceTrig.swift" "$g/TickClock.swift" "$g/PassDrivetrain.swift" "$g/StockPassData.generated.swift" "$prior/route/SaffronPassRoute.swift" "$prior/route/SaffronRouteData.generated.swift" "$here/SaffronRoadRibbon.swift" "$here/RibbonChecks.swift" -o "$out/ribbon-check"
"$out/ribbon-check" "$out/scene" |tee "$out/native-ribbon.log"
"$swift" -O -whole-module-optimization -swift-version 5 -parse-as-library "$g/PassReferenceTrig.swift" "$g/TickClock.swift" "$g/PassDrivetrain.swift" "$g/StockPassData.generated.swift" "$g/PassAssists.swift" "$g/PassAssistData.generated.swift" "$g/PassTires.swift" "$g/StockPassTireData.generated.swift" "$g/PassSuspension.swift" "$g/PassSuspensionData.generated.swift" "$g/PassMotion.swift" "$g/PassMotionData.generated.swift" "$g/Node24RelaxationExp.swift" "$g/StockRailData.generated.swift" "$g/PassSessionData.generated.swift" "$g/LandscapeArrowInput.swift" "$g/LandscapeArrowData.generated.swift" "$g/CanyonPassRoute.swift" "$g/CanyonRouteData.generated.swift" "$prior/route/SaffronPassRoute.swift" "$prior/route/SaffronRouteData.generated.swift" "$prior/ride/SaffronRailContact.swift" "$prior/ride/SaffronGroundedSession.swift" "$prior/ride/GroundedSaffronRide.swift" "$out/frame/SaffronRideFrameAdapter.swift" "$out/frame/SaffronFrameChecks.swift" -o "$out/frame-check"
"$out/frame-check" |tee "$out/native-frame.log"
