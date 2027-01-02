#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);selected=$(realpath "$1");mode=$2;out=$3;tripleLane=$(realpath "$4")
[[ "$mode" == parent || "$mode" == candidate ]];[[ ! -e "$out" ]];mkdir -p "$out";out=$(realpath "$out")
names=(PassReferenceTrig TickClock PassDrivetrain StockPassData.generated PassAssists PassAssistData.generated PassTires StockPassTireData.generated PassSuspension PassSuspensionData.generated PassMotion PassMotionData.generated Node24RelaxationExp StockRailData.generated PassSessionData.generated GroundedPassSession CanyonPassRoute CanyonRouteData.generated CanyonRailContact GroundedCanyonRide NativeDownhillPracticeRoute NativeSoloLaunchCatalog NativeSoloLaunchSource.generated EmberPassRoute EmberRailContact GroundedEmberRide EmberRouteData.generated SaltglassRouteData.generated KestrelRouteData.generated VesperRouteData.generated NativeSoloRecordContract NativeSoloRecordCatalog.generated NativeSoloPassJudge NativeSoloTougeChallenge NativePracticePBOwner SoloDrift NativeDownhillTrialRun)
flags=(-swift-version 5 -parse-as-library -D HIGHWAY_NATIVE_EMBER_ROUTE -D HIGHWAY_NATIVE_SALTGLASS_ROUTE -D HIGHWAY_NATIVE_KESTREL_ROUTE -D HIGHWAY_NATIVE_VESPER_ROUTE -D HIGHWAY_NATIVE_MOUNTAIN_TRIALS -D HIGHWAY_NATIVE_PRACTICE_PB -D HIGHWAY_NATIVE_ATTACK_GHOST)
if [[ "$mode" == parent ]];then
 flags+=(-D QUALIFY_LAYOUT2_PARENT_COUNTEREXAMPLE)
 python3 -B - "$selected" <<'PY'
import hashlib,json,pathlib,sys
p=pathlib.Path(sys.argv[1]);o={v.name:hashlib.sha256(v.read_bytes()).hexdigest() for v in p.glob('*.swift')};assert len(o)==471 and hashlib.sha256((json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='4fa7da982edecab1bbcde31ff8cd3a7e32327d154235ec07b3c8b0fcd795947e'
PY
else
 names+=(SunlineRouteData.generated LanternRestRouteData.generated BlackSunRouteData.generated OrbitalRouteData.generated OrbitalBankedRoute GroundedOrbitalRide EclipseRouteData.generated EclipseDividedRoute GroundedEclipseRide)
 flags+=(-D HIGHWAY_NATIVE_SUNLINE_ROUTE -D HIGHWAY_NATIVE_LANTERN_REST_ROUTE -D HIGHWAY_NATIVE_BLACK_SUN_ROUTE -D HIGHWAY_NATIVE_ORBITAL_GROUNDED -D HIGHWAY_NATIVE_ECLIPSE_GROUNDED)
 python3 -B "$here/compose.py" --verify "$selected"
fi
files=();for n in "${names[@]}";do [[ -f "$selected/$n.swift" ]];files+=("$selected/$n.swift");done
"${SWIFTC:-swiftc}" -Onone "${flags[@]}" -module-cache-path "$out/cache" "${files[@]}" "$tripleLane/ScopeChecks.swift" -o "$out/check"
"$out/check" | tee "$out/result.txt"
