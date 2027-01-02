#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");old=$(realpath "$2");orchard=$(realpath "$3");grouped=$(realpath "$4");oldPB=$(realpath "$5");newPB=$(realpath "$6");negPB=$(realpath "$7");oldGroup=$(realpath "$8");out=$9
[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide SaffronPassRoute SaffronRouteData.generated SaffronRailContact GroundedSaffronRide FoxfirePassRoute FoxfireRouteData.generated FoxfireRailContact GroundedFoxfireRide PearlPassRoute PearlRouteData.generated PearlRailContact GroundedPearlRide NativeDownhillPracticeRoute NativeDownhillPreparation NativeModeSwitchOwner NativeSoloLaunchCatalog NativeSoloLaunchSource.generated NativeSoloLaunchGate NativeSoloEditionMenuPublication SliceAsset GroundedRideFrameAdapter LandscapeArrowInput LandscapeArrowData.generated NativeOriginalThumbInput ArrowSurfaceLayout NativeSoloSettings NativeSoloCameraCatalogue.generated GroundedZxcSportLab SaffronRoadRibbon PearlRenderDomain PearlRuntimePackets VioletPassRoute VioletRouteData.generated VioletRailContact GroundedVioletRide VioletRenderDomain VioletRuntimePackets OriginalNativeMenuModel ZxcSportTouchBinding ArrowTouchDispatch NativeSoloPassJudge NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloRecordStore NativeSoloPassFilm NativeSoloTougeChallenge NativePracticePBOwner SoloDrift NativeDownhillTrialRun GhostVisibility OrchardPassRoute OrchardRouteData.generated OrchardRailContact GroundedOrchardRide OrchardRenderDomain OrchardRuntimePackets)
files=();for n in "${names[@]}";do files+=("$stage/$n.swift");done
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_ORIGINAL_MENU -D HIGHWAY_NATIVE_SAFFRON_ROUTE -D HIGHWAY_NATIVE_SAFFRON_UPRIGHT -D HIGHWAY_NATIVE_SAFFRON_PURE_ROLL -D HIGHWAY_NATIVE_FOXFIRE_ROUTE -D HIGHWAY_NATIVE_FOXFIRE_UPRIGHT -D HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL -D HIGHWAY_NATIVE_PEARL_ROUTE -D HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER -D HIGHWAY_NATIVE_PRACTICE_PB -D HIGHWAY_NATIVE_VIOLET_ROUTE -D HIGHWAY_NATIVE_VIOLET_PERIODIC_RENDER -D HIGHWAY_NATIVE_MOUNTAIN_TRIALS -D HIGHWAY_NATIVE_ATTACK_GHOST -D HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION -D HIGHWAY_NATIVE_ORCHARD_ROUTE -D HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER)
compile() { local dest=$1;shift;"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -module-cache-path "$out/host-cache" "${files[@]}" "$@" -o "$out/$dest"; }
compile old-trials "$here/../downhill-mountain-trials-source/TrialChecks.swift" "$here/../downhill-mountain-trials-source/TrialTouchChecks.swift"
"$out/old-trials" "$old" "$out/old-trial-store" | tee "$out/old-trials.txt"
compile old-ghost "$here/../downhill-attack-ghost-product/FullGhostTouchChecks.swift"
"$out/old-ghost" "$old" "$oldGroup" | tee "$out/old-ghost.txt"
compile orchard-trials "$here/../downhill-orchard-source/OrchardTrialChecks.swift" "$here/../downhill-orchard-source/OrchardTouchChecks.swift"
"$out/orchard-trials" "$orchard" "$out/orchard-trials-store" | tee "$out/orchard-trials.txt"
compile orchard-product "$here/OrchardProductHostChecks.swift"
"$out/orchard-product" | tee "$out/orchard-product.txt"
compile orchard-paired "$here/OrchardPairedChecks.swift"
"$out/orchard-paired" "$orchard" "$grouped" "$out/orchard-paired-store" "$old" | tee "$out/orchard-paired.txt"
python3 - "$oldPB" "$newPB" "$out/combined-pb.json" <<'PY'
import json,sys,pathlib
old,new=map(lambda x:json.load(open(x)),sys.argv[1:3]);assert old['sourceRevision']==new['sourceRevision'] and old['sourceTree']==new['sourceTree'] and len(old['cases'])==7 and len(new['cases'])==3
old['cases']+=new['cases'];pathlib.Path(sys.argv[3]).write_text(json.dumps(old,separators=(',',':')))
PY
compile orchard-pb "$here/OrchardPracticePBChecks.swift"
"$out/orchard-pb" "$out/combined-pb.json" "$out/pb-store" "$negPB" | tee "$out/orchard-pb.txt"
