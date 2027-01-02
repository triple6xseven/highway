#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);base=$(realpath "$1");overlay=$(realpath "$2");r4=$(realpath "$3");source=$(realpath "$4");out=$5
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
python3 -B "$here/verify-source-bundle.py" "$source"
sha() { python3 -c 'import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$1"; }
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SoloHighwayRoute SoloHighwayTraffic SoloHighwayAwards SoloHighwaySceneryPlan SoloHighwayLifePlan SoloHighwaySceneryAssets)
files=();for name in "${names[@]}"; do if [[ -f "$overlay/$name.swift" ]];then files+=("$overlay/$name.swift");else files+=("$base/$name.swift");fi;done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_FREE_RIDE_SOURCE)
visual=("$here/NativeOriginalHighwayChase.swift" "$here/NativeHighwayVisualDomain.swift" "$here/NativeHighwayStockVisual.swift" "$here/NativeHighwayWideRoadFrame.swift" "$here/NativeHighwayHorizonVisual.swift")
if [[ $(uname -s) == Darwin ]];then xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" "${flags[@]}" -module-cache-path "$out/sdk-cache" -emit-module -module-name PrivateHighwayVisual "${files[@]}" "${visual[@]}" -o "$out/PrivateHighwayVisual.swiftmodule";echo FREE_RIDE_VISUAL_IPHONEOS_SUBSET_TYPECHECK_PASS_NO_STAGE;fi
compile(){ local name=$1;shift;"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$@" "$here/$name.swift" -o "$out/$name"; }
chase="$source/ORIGINAL-CHASE-r2.json";stock="$source/original-stock-plaza-r5";scenes="$source/original-scene-r3";desc="$stock/PLAZA-DESCRIPTORS.json";horizon="$source/native-horizon-r1/original-horizon-r1";gpu="$source/native-gpu-r1/source-inputs-r2";shellHash=$(sha "$stock/stock-shell-positions.bin");wheelHash=$(sha "$stock/stock-wheel-positions.bin");descHash=$(sha "$desc")
compile HighwayChaseChecks "${visual[0]}";"$out/HighwayChaseChecks" "$chase" "$r4" | tee "$out/chase-results.txt"
compile HighwayVisualDomainChecks "${visual[1]}";"$out/HighwayVisualDomainChecks" "$scenes" "$r4" "$desc" "$descHash" | tee "$out/scene-results.txt"
compile HighwayStockVisualChecks "${visual[0]}" "${visual[2]}";"$out/HighwayStockVisualChecks" "$stock" "$r4" "$chase" "$shellHash" "$wheelHash" | tee "$out/stock-results.txt"
compile HighwayHorizonChecks "${visual[0]}" "${visual[1]}" "${visual[4]}";"$out/HighwayHorizonChecks" "$horizon" "$chase" "$r4/rigid-fresh-steer.json" "$desc" "$descHash" | tee "$out/horizon-results.txt"
compile HighwayRoadHorizonHostChecks "${visual[@]}";"$out/HighwayRoadHorizonHostChecks" "$gpu" "$scenes" "$stock" "$r4/rigid-fresh-steer.json" "$chase" "$out/native-inputs" "$shellHash" "$wheelHash" "$descHash" "$horizon/HORIZON.json" | tee "$out/road-horizon-results.txt"
