#!/bin/bash
# Actual Apple SDK source-only qualification, production flags (no host seam).
set -euo pipefail
[[ "$(uname -s)" == Darwin ]] || { echo 'actual Apple Xcode/iPhoneOS SDK required; no Linux substitute' >&2;exit 2; }
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
app="$here/..";city="$app/..";stage="$city/stage";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";package="$city/package";input="$city/../platform/input"
root=$(CDPATH= cd -- "$city/../../.." && pwd);renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
python3 - "$root" <<'PY'
import hashlib,pathlib,sys
root=pathlib.Path(sys.argv[1]);p=root/'native/ios/city-lab/world/platform-qualification/swift-sha256.txt'
rows=[line.split('  ') for line in p.read_text().splitlines()]
if len(rows)!=33 or len({rel for _,rel in rows})!=33:raise SystemExit('canonical compile list drift')
for sha,rel in rows:
    file=root/rel
    if pathlib.Path(rel).is_absolute() or '..' in pathlib.Path(rel).parts or file.is_symlink() or not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest()!=sha:
        raise SystemExit('canonical owner source hash drift: '+rel)
if not rows[-1][1].endswith('/vehicle-session/tests/CityVehicleSessionChecks.swift'):raise SystemExit('canonical test entry drift')
PY
sourceFiles=()
while read -r sha rel; do
    [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
    sourceFiles+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#sourceFiles[@]} == 32 ]]
visualFiles=("$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift" "$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$composite/CitySharedChaseView.swift" "$frame/live-material-qualification/CityLiveClearMaterial.swift")
metalFiles=("$stock/NativeCityStockTerrainMetal.swift" "$palm/NativePalmMetal.swift" "$composite/NativeCityCompositeMetal.swift" "$renderer/materials/ZxcMaterialResource.swift" "$renderer/materials/ZxcMaterialMetal.swift" "$draw/NativeCityVehicleDraw.swift")
otherFiles=("$package/CityPracticeResourceBundle.swift" "$package/advanced-v1/CityPracticeAdvancedResourcesV1.swift" "$app/CityPracticeFrameEvents.swift" "$app/CityPracticeInputBinding.swift" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift")
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM
xcodebuild -version
check() {
    local sdk="$1" target="$2";shift 2
    xcrun --sdk "$sdk" swiftc -swift-version 5 -parse-as-library -typecheck -target "$target" -sdk "$(xcrun --sdk "$sdk" --show-sdk-path)" -module-cache-path "$tmp/$sdk-modules" \
      -D HIGHWAY_CITY_STAGE_METAL -D HIGHWAY_CITY_CHASE_VIEW "${sourceFiles[@]}" "${visualFiles[@]}" "${metalFiles[@]}" "${otherFiles[@]}" "$stage/CityPracticeStage.swift" "$here/CityQualifiedRecoveryAdapter.swift" "$@"
}
for target in arm64-apple-ios18.0 arm64-apple-ios18.0-simulator x86_64-apple-ios18.0-simulator;do
    sdk=iphoneos;[[ "$target" != *-simulator ]] || sdk=iphonesimulator
    check "$sdk" "$target"
    echo "CITY_X28_ADAPTER_IOS_SDK_PASS $target actual production Swift source typecheck; no app or GPU"
done
# It is also a compile-time error for an actual production iPhone module
# to attempt the synthetic fixture submission seam or source raw sampler.
cat > "$tmp/forbidden.swift" <<'SWIFT'
@MainActor func nonexistentProductionSyntheticFlight(_ adapter:CityQualifiedRecoveryAdapter,_ identity:CityStageCommandIdentity,_ run:CityStageRun) {
    _=adapter.recordSyntheticFlightForHost(identity,run:run)
    _=adapter.advanceSourceForHost(at:0,run:run,raw:PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false))
}
SWIFT
if check iphoneos arm64-apple-ios18.0 "$tmp/forbidden.swift" >"$tmp/negative.log" 2>&1;then echo 'production unexpectedly admits host-only synthetic submission or raw sampler' >&2;exit 1;fi
grep -Fq "has no member 'recordSyntheticFlightForHost'" "$tmp/negative.log" && grep -Fq "has no member 'advanceSourceForHost'" "$tmp/negative.log" || { cat "$tmp/negative.log" >&2;exit 1; }
echo 'CITY_X28_PRODUCTION_HOST_SEAM_ABSENT actual iPhoneOS SDK; no synthetic command/raw source execution'
