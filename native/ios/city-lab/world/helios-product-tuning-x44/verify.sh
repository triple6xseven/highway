#!/usr/bin/env bash
set -euo pipefail
[[ $# == 1 || $# == 2 && "$2" == apple-sdk ]] || { echo 'verify.sh EXACT_X44_SOURCE [apple-sdk]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)";world="$(cd "$q/.."&&pwd)";city="$(cd "$world/.."&&pwd)";frame="$city/frame";phys="$city/../core/physics";tune="$city/../core/tuning";renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";draw="$frame/vehicle-draw";pose="$frame/vehicle-pose";replay="$city/visual-replay"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$1" "$tmp" "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" "$q/MechanicalChecks.swift.txt" "$tune" <<'PY_SEAL'
from pathlib import Path
from hashlib import sha256
import sys
source=Path(sys.argv[1]).read_bytes();assert sha256(source).hexdigest()=='47e42b4ce3fdcbf0f9639f14817ebc215307ef5cd8a7630b454e979155643f07'
d=Path(sys.argv[2]);(d/'source.json').write_bytes(source)
raw=Path(sys.argv[3]).read_bytes();assert sha256(raw).hexdigest()=='f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84'
(d/'MechanicalChecks.swift').write_text(raw.decode().split('@main struct CityVehicleSessionChecks')[0]+Path(sys.argv[4]).read_text())
for name,pin in [('TuningSelection.swift','834e3621a2008b2c618f437c783acdb616c996b3cacd9f443617194422debd35'),('TuningSetup.swift','5d1685ce2fed8113282d980eed98e044754ec99ed112e195949662a0c5fce5ae'),('TuningStockData.generated.swift','c9074e7fec863f824420ee3a73876bcfcac0a9dccfd7903d6c09fc15355ad818')]:
 assert sha256((Path(sys.argv[5])/name).read_bytes()).hexdigest()==pin
PY_SEAL
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$city/app/helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$city/app/helios-driving-replay-x36/make-overlays.py" "$tmp"
python3 "$city/app/helios-angular-oracle-x37/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
python3 "$city/app/helios-runtime-window-x38/make-stage-overlay.py" "$tmp"
python3 "$q/make-mechanical-overlays.py" "$tmp"
tar -xzf "$city/package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz" -C "$tmp"
old="$tmp/CityPracticeAdvancedAssetsV1";mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/CityPracticeStage.swift" "$tmp/CityVehicleControls.swift" "$tmp/CityVehicleMotion.swift" "$tmp/CityVehicleTyres.swift" "$city/app/helios-angular-oracle-x37/Node24RelaxationExp.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-admission-x36/CityHeliosAdmission.swift")
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do src+=("$world/$f.swift");done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated};do src+=("$phys/$f.swift");done
src+=("$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift" "$tune/TuningSelection.swift" "$tune/TuningSetup.swift" "$tune/TuningStockData.generated.swift" "$q/CityMechanicalConfigurationX44.swift")
args=("$tmp/source.json" "$world/fixtures/HeliosOrbitalTiles.json" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$old/traffic-registry.json" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$old/terrain-west.json")
flags=(-Onone -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY)
if [[ ${2:-} == apple-sdk ]];then
 [[ $(uname -s) == Darwin ]]||{ echo 'actual Apple SDK required';exit 2; }
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc "${flags[@]}" -target arm64-apple-ios18.0 -sdk "$sdk" -typecheck "${src[@]}"
 echo 'X44_MECHANICAL actual iPhoneOS SDK typecheck only';exit 0
fi
"${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$tmp/MechanicalChecks.swift" -o "$tmp/host"
"$tmp/host" "${args[@]}"

if [[ ${X44_SETUP_MUTANT:-0} == 1 ]];then
 python3 - "$tmp/CityVehicleControls.swift" <<'PY_MUTANT'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();a='d.axleTorque=d.torque*ratio*setup.finalDrive*setup.efficiency';assert s.count(a)==2
p.write_text(s.replace(a,'d.axleTorque=d.torque*ratio*StockPassData.profiles[31].finalDrive*setup.efficiency',1))
PY_MUTANT
 "${SWIFTC:-swiftc}" "${flags[@]}" "${src[@]}" "$tmp/MechanicalChecks.swift" -o "$tmp/mutant"
 if "$tmp/mutant" "${args[@]}" > "$tmp/mutant.log" 2>&1;then echo 'stock final-drive mutant unexpectedly passed' >&2;exit 1;fi
 grep -F 'X44_MECHANICAL_FAIL drift-helios134/1' "$tmp/mutant.log"
 echo 'X44_MECHANICAL compiled stock-final-drive in named owner mutant rejected'
fi
