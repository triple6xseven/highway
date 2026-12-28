#!/bin/bash
# Inactive City source and Apple SDK qualification. Never build/install an app,
# change a web source or publish any result beyond this CI receipt.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../.." && pwd)
cd "$root"
mode=${1:---host}
[[ "$mode" == --host || "$mode" == --apple-sdk || "$mode" == --apple-metal ]] || { echo 'Use --host, --apple-sdk or --apple-metal' >&2; exit 1; }
[[ $# -le 1 ]]
source=$(git rev-parse HEAD)
city=9c9b6057e748332cb172de3b7a96a4158debb9c6
art=2bb35b1ea71b80acae63d5effbf8e616adc08274
[[ "$(git rev-parse "$city:src")" == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ "$(git rev-parse "$art:src")" == bdbde5d7dbbece7035d350a02891de8e59e17daf ]]
[[ "$(git rev-parse HEAD:src)" == "$(git rev-parse "$art:src")" ]]
[[ "$(node -p 'process.version')" == v24.24.0 ]]
git diff --quiet HEAD --
world=native/ios/city-lab/world
frame=native/ios/city-lab/frame
assets=native/ios/renderer/assets/contract
pack="$assets/palm-pack"
# The exact disjoint reviewed owner subtrees, not a reconstruction from a
# local working directory or a modified production/core candidate.
[[ "$(git rev-parse "HEAD:$world/vehicle-support")" == f0b30cad98b2c8074aeb24d9e4cf7dac530720f3 ]]
[[ "$(git rev-parse "HEAD:$world/vehicle-motion")" == 8b0ab7a0da6249899e5006e9a2eba4d62908b99c ]]
[[ "$(git rev-parse "HEAD:$world/vehicle-controls")" == cd8e0b4d5aa3afe2a588e31ccc84ca7803d3a9a1 ]]
[[ "$(git rev-parse "HEAD:$frame/terrain")" == c5b89d5e231361b407f435259cd9a97f97bd5ca4 ]]
[[ "$(git rev-parse "HEAD:$pack/metal")" == 3687d59bf052598b71290cd240658de2e0b6c6ec ]]
if [[ "$mode" == --apple-metal ]]; then
  # Separate real Apple GPU lane: failure of a Darwin world-source oracle
  # must not suppress the independently qualified Palm GPU evidence. The
  # owner entrypoint verifies both exact iOS shader compile and real macOS
  # offscreen Metal draw/readback; there is no CPU-only fallback here.
  bash "$pack/metal/tests/verify-palm-metal.sh" --ios-sdk
  bash "$pack/metal/tests/verify-palm-metal.sh"
else
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT HUP INT TERM
  files=( "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$frame/CityFrameBinding.swift" \
          "$assets/NativeAssetCatalog.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" )
  if [[ "$mode" == --apple-sdk ]]; then
    # Do this before the distinct, host-generated original JavaScript
    # numerical gates. SDK success alone may not qualify a failed oracle.
    physics=native/ios/core/physics
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 \
      -module-cache-path "$tmp/ios-modules" -sdk "$sdk" "${files[@]}" \
      "$world/vehicle-support/CityVehicleSupport.swift" "$world/vehicle-motion/CityVehicleMotion.swift" \
      "$world/vehicle-controls/CityVehicleControls.swift" "$frame/terrain/CityTerrainPack.swift" \
      "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift" \
      "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" \
      "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift" \
      "$pack/metal/NativePalmDrawContract.swift" "$pack/metal/NativePalmMetal.swift"
    echo 'CITY_JOINED_IOS_SDK_PASS arm64-apple-ios16.0 combined source typecheck only; no rendering/device claim'
  fi
  # All source-bearing owner gates execute on this same tree. No cached
  # pass, skipped branch or softened tolerance is accepted.
  bash "$world/tests/verify-city-world.sh"
  bash "$world/contact/tests/verify-city-contact.sh"
  bash "$world/vehicle-support/tests/verify-city-vehicle-support.sh"
  bash "$world/vehicle-motion/tests/verify-city-vehicle-motion.sh"
  bash "$world/vehicle-controls/tests/verify-city-vehicle-controls.sh"
  if [[ "$mode" == --apple-sdk ]]; then
    bash "$assets/tests/verify-asset-contract.sh" --ios-sdk
    bash "$pack/tests/verify-palm-pack.sh" --ios-sdk
  else
    bash "$assets/tests/verify-asset-contract.sh"
    bash "$pack/tests/verify-palm-pack.sh"
  fi
  bash "$frame/tests/verify-city-frame.sh"
  bash "$frame/tests/negative-controls.sh"
  bash "$frame/terrain/tests/verify-terrain.sh"
  bash "$pack/metal/tests/verify-palm-metal.sh" --cpu-only
  # Existing joint executable consumes actual independently verified packed
  # art, original placements and contact contracts, without a stage owner.
  mkdir -p "$tmp/package/city/foliage"
  cp "$pack/Palm.native.bin" "$tmp/package/city/foliage/palm.native.bin"
  swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY \
      "${files[@]}" "$here/CityJoinedChecks.swift" -o "$tmp/checks"
  "$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$frame/fixtures/PalmPlacements.json" \
      "$assets/catalog.v1.json" "$pack/palm-catalog.v1.json" "$tmp/package"
fi
# Packaging/production exclusion: City-only source files never appear as an
# app target or its resources in any of the three committed Xcode projects.
for pbx in native/ios/HighwayNative{,Practice,PracticeUITest}.xcodeproj/project.pbxproj; do
  if grep -Eq 'city-lab/|renderer/assets/contract/' "$pbx"; then
    echo "Unexpected City lab activation: $pbx" >&2; exit 1
  fi
done
[[ "$(git rev-parse HEAD)" == "$source" ]]
git diff --quiet HEAD --
if [[ "$mode" == --apple-metal ]]; then
  printf 'CITY_PALM_METAL_QUALIFICATION_PASS source=%s city=%s art=%s; actual Apple offscreen Palm-only readback, not terrain Metal/device FPS/IPA\n' "$source" "$city" "$art"
else
  printf 'CITY_QUALIFICATION_PASS source=%s city=%s art=%s mode=%s; inactive CPU and optional SDK typecheck, no device/GPU/IPA/deploy claim\n' "$source" "$city" "$art" "$mode"
fi
