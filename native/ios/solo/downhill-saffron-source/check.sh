#!/usr/bin/env bash
# check.sh CURRENT_SOURCE_REPO EXACT_BUILD60_COMBINED_GRAPH AUTHENTIC_ZXCSLICE_JSON FRESH_OUTPUT
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");g=$(realpath "$2");slice=$(realpath "$3");out=$4
[[ ! -e "$out" && $(node --version) == v24.24.0 ]]
python3 - "$slice" <<'PY'
import hashlib,sys
assert hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest()=='2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467'
PY
mkdir "$out";out=$(realpath "$out")
node "$here/generate.mjs" "$repo" "$out/source"
python3 -B "$here/prepare-route.py" "$repo" "$g" "$out/source" "$out/route"
cmp "$out/source/inventory.json" "$here/original-route-inventory.json"
cmp "$out/source/source-receipt.json" "$here/source-receipt.json"
swift="${SWIFTC:-swiftc}"
"$swift" -O -swift-version 5 -parse-as-library "$g/PassReferenceTrig.swift" "$g/TickClock.swift" "$g/PassDrivetrain.swift" "$g/StockPassData.generated.swift" "$g/CanyonPassRoute.swift" "$g/CanyonRouteData.generated.swift" "$out/route/SaffronPassRoute.swift" "$out/route/SaffronRouteData.generated.swift" "$out/route/RouteChecks.swift" -o "$out/route-check"
"$out/route-check" "$out/source/oracle.json" |tee "$out/native-route.log"
"$swift" -O -swift-version 5 -parse-as-library -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_TIDAL_LIVE_CANDIDATE "$g/NativeSoloLaunchSource.generated.swift" "$g/NativeSoloLaunchCatalog.swift" "$g/NativeSoloLaunchGate.swift" "$g/NativeSoloEditionMenuPublication.swift" "$g/NativeModeSwitchOwner.swift" "$g/SliceAsset.swift" "$here/OfferChecks.swift" -o "$out/menu-check"
"$out/menu-check" "$out/source/inventory.json" "$slice" |tee "$out/actual-menu.log"
python3 -B "$here/prepare-ride-oracle.py" "$repo" "$out/ride-oracle.mjs"
node "$out/ride-oracle.mjs" "$out/ride-oracle.json" |tee "$out/original-ride.log"
python3 -B "$here/prepare-ride-native.py" "$repo" "$g" "$out/route" "$out/ride-oracle.json" "$out/ride"
"$swift" -O -whole-module-optimization -swift-version 5 -parse-as-library "$g/PassReferenceTrig.swift" "$g/TickClock.swift" "$g/PassDrivetrain.swift" "$g/StockPassData.generated.swift" "$g/PassAssists.swift" "$g/PassAssistData.generated.swift" "$g/PassTires.swift" "$g/StockPassTireData.generated.swift" "$g/PassSuspension.swift" "$g/PassSuspensionData.generated.swift" "$g/PassMotion.swift" "$g/PassMotionData.generated.swift" "$g/Node24RelaxationExp.swift" "$g/StockRailData.generated.swift" "$g/PassSessionData.generated.swift" "$out/route/SaffronPassRoute.swift" "$out/route/SaffronRouteData.generated.swift" "$out/ride/SaffronRailContact.swift" "$out/ride/SaffronGroundedSession.swift" "$out/ride/GroundedSaffronRide.swift" "$out/ride/RideChecks.swift" -o "$out/ride-check"
"$out/ride-check" "$out/ride-oracle.json" |tee "$out/native-ride.log"
