#!/usr/bin/env bash
set -euo pipefail
[[ $# == 1 || $# == 2 ]] || { echo 'verify.sh EXACT_X43_SOURCE [apple-sdk|apple-gpu]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)";city="$(cd "$q/../.."&&pwd)";world="$city/world";stage="$city/stage";frame="$city/frame";phys="$city/../core/physics"
renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";draw="$frame/vehicle-draw";pose="$frame/vehicle-pose";replay="$city/visual-replay"
x41="$frame/helios-product-traffic-x41";x42="$frame/helios-product-debris-x42";traffic="$world/vehicle-traffic-composed-metal"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$1" "$tmp" <<'PY_SEAL'
from pathlib import Path
from hashlib import sha256
import sys,gzip
raw=Path(sys.argv[1]).read_bytes()
if raw.startswith(b'\x1f\x8b'):
    assert sha256(raw).hexdigest()=='8a34d1aebe5f6c05361a203edc11e6613c7161be3f01e5373c80540e882e18c5'
    raw=gzip.decompress(raw)
assert sha256(raw).hexdigest()=='5bf7c979e242dcd7b2c607364859038e4706fd37e91df7348c8c7eaa070c9f07'
(Path(sys.argv[2])/'oracle.json').write_bytes(raw)
PY_SEAL
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$city/app/helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$city/app/helios-driving-replay-x36/make-overlays.py" "$tmp"
python3 "$city/app/helios-angular-oracle-x37/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
python3 "$city/app/helios-runtime-window-x38/make-stage-overlay.py" "$tmp"
python3 "$x41/make-session-probe.py" "$tmp/CityVehicleSession.swift"
python3 "$x41/make-traffic-overlay.py" "$tmp/CityTrafficFullContextAuthority.swift"
python3 "$q/make-body-overlay.py" "$tmp/CityTrafficFullContextAuthority.swift"
python3 "$q/make-stage-overlay.py" "$tmp/CityPracticeStage.swift"
mkdir -p "$tmp/package/city/foliage";cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
tar -xzf "$city/package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz" -C "$tmp"
old="$tmp/CityPracticeAdvancedAssetsV1";context="$tmp/CityComposedVisualAssetsV1"
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/CityPracticeStage.swift"
 "$tmp/CityVehicleTyres.swift" "$city/app/helios-angular-oracle-x37/Node24RelaxationExp.swift" "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-admission-x36/CityHeliosAdmission.swift")
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do src+=("$world/$f.swift");done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do src+=("$phys/$f.swift");done
src+=("$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift"
 "$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$terrain/visual-context-draw/CityTerrainContextDrawPlan.swift" "$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift" "$world/vehicle-traffic-material-metal/CityTrafficMaterial.swift" "$tmp/CityTrafficFullContextAuthority.swift" "$traffic/CityTrafficComposedPlan.swift" "$x42/CityTrafficDebrisX42.swift")
args=("$tmp/oracle.json" "$world/fixtures/HeliosOrbitalTiles.json" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$old/traffic-registry.json" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$frame/fixtures/PalmPlacements.json" "$pack/palm-catalog.v1.json" "$tmp/package" "$terrain/fixtures" "$context/MovingTraffic/moving-mesh.bin" "$x42/Debris.native.bin" "$old/terrain-west.json")
compiler="${SWIFTC:-swiftc}";flags=(-Onone -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY)
mode=${2:-host}
if [[ "$mode" == apple-sdk || "$mode" == apple-gpu ]];then
 [[ $(uname -s) == Darwin ]] || { echo 'Actual Apple SDK/GPU required';exit 2; }
 sdkName=iphoneos;[[ "$mode" == apple-gpu ]]&&sdkName=macosx
 sdk=$(xcrun --sdk "$sdkName" --show-sdk-path)
 node "$traffic/make-composed-traffic-shader.mjs" "$tmp/TrafficComposed.metal"
 [[ $(shasum -a 256 "$tmp/TrafficComposed.metal"|cut -d' ' -f1) == 1c508ca9913bf63c6043780e229d6eab0f9ccd67434e535ec7c02bdfea699c76 ]]
 [[ $(shasum -a 256 "$x42/TrafficDebris.metal"|cut -d' ' -f1) == 3d5dbe68a5eb8f22c57c16e2b467d893c6a52ea1fda3c49f3a0d4ef6ef52cf24 ]]
 for name in body debris;do file="$tmp/TrafficComposed.metal";[[ "$name" == debris ]]&&file="$x42/TrafficDebris.metal";xcrun --sdk "$sdkName" metal -fno-fast-math -c "$file" -o "$tmp/$name.air";xcrun --sdk "$sdkName" metallib "$tmp/$name.air" -o "$tmp/$name.metallib";done
 metal=("$traffic/CityTrafficComposedMetal.swift" "$x42/CityTrafficDebrisMetalX42.swift" "$q/AppleCompositionChecks.swift")
 if [[ "$mode" == apple-sdk ]];then
  xcrun --sdk iphoneos swiftc "${flags[@]}" -target arm64-apple-ios18.0 -sdk "$sdk" -typecheck "${src[@]}" "${metal[@]}"
  echo 'X43_COMPOSITION actual iPhoneOS SDK + both MSL compiled';exit 0
 fi
 xcrun --sdk macosx swiftc "${flags[@]}" -sdk "$sdk" -D X43_APPLE_GPU "${src[@]}" "${metal[@]}" "$q/CompositionChecks.swift" -o "$tmp/apple"
 [[ $(shasum -a 256 "$q/OriginalCompositionRaster.v1.rgba.gz"|cut -d' ' -f1) == d761115cd271cd794d2f646cbd2c880fcea3147164dacc926d0ff46b86a3f395 ]]
 gzip -dc "$q/OriginalCompositionRaster.v1.rgba.gz" > "$tmp/reference.rgba"
 "$tmp/apple" "${args[@]}" "$tmp/body.metallib" "$tmp/debris.metallib" "$q/OriginalCompositionRaster.v1.json" "$tmp/reference.rgba"
elif [[ "$mode" == host ]];then
 "$compiler" "${flags[@]}" "${src[@]}" "$q/CompositionChecks.swift" -o "$tmp/host"
 "$tmp/host" "${args[@]}"
 if [[ ${X43_GUARD_MUTANT:-0} == 1 ]];then
  python3 - "$tmp/CityTrafficFullContextAuthority.swift" <<'PY_MUTANT'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();a='}else if trafficTerrain != nil && !query.quiet && !visibleBursts.isEmpty{';assert s.count(a)==1
p.write_text(s.replace(a,'}else if false{'))
PY_MUTANT
  "$compiler" "${flags[@]}" "${src[@]}" "$q/CompositionChecks.swift" -o "$tmp/mutant"
  if "$tmp/mutant" "${args[@]}" > "$tmp/mutant.log" 2>&1;then echo 'body-only guard mutant unexpectedly passed' >&2;exit 1;fi
  grep -F 'trafficWestTruck/285 existing body-only guard relaxed' "$tmp/mutant.log"
  echo 'X43_COMPOSITION compiled body-only omission mutant rejected'
 fi
else echo 'unknown mode' >&2;exit 2;fi
