#!/usr/bin/env bash
set -euo pipefail
owner="$RUNNER_TEMP/owner"
lane=native/ios/solo/city-asterion-population
damage=native/ios/solo/city-asterion-damage
drive=native/ios/solo/city-asterion-damage-drive
product=native/ios/solo/city-asterion-product-drawable
mkdir -p "$RUNNER_TEMP/three/node_modules/three"
curl -fsSL --retry 2 https://registry.npmjs.org/three/-/three-0.187.0.tgz -o "$RUNNER_TEMP/three.tgz"
test "$(openssl dgst -sha512 -binary "$RUNNER_TEMP/three.tgz" | openssl base64 -A)" = 'Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA=='
tar -xzf "$RUNNER_TEMP/three.tgz" --strip-components=1 -C "$RUNNER_TEMP/three/node_modules/three"
export HIGHWAY_NODE_MODULES="$RUNNER_TEMP/three/node_modules"
node "$owner/native/ios/city-lab/world/helios-product-expansion-x44/capture-corridor.mjs" "$RUNNER_TEMP/corridor.json"
node "$owner/native/ios/city-lab/world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$RUNNER_TEMP/registry.json" "$RUNNER_TEMP/components.json"
python3 -B native/ios/solo/city-asterion-source-frame/capture.py "$owner" "$RUNNER_TEMP/corridor.json" "$RUNNER_TEMP/frame-witness.json"
python3 -B "$lane/capture.py" "$owner" "$RUNNER_TEMP/corridor.json" "$RUNNER_TEMP/frame-witness.json" "$RUNNER_TEMP/population-witness.json"
python3 -B "$lane/capture-traffic.py" "$owner" "$RUNNER_TEMP/corridor.json" "$RUNNER_TEMP/frame-witness.json" "$HIGHWAY_NODE_MODULES/three" "$RUNNER_TEMP/traffic-witness.json"
python3 -B "$lane/capture-facades.py" "$owner" "$RUNNER_TEMP/asterion-facades"
python3 -B "$damage/export.py" "$owner" "$RUNNER_TEMP/damage38.json"
node "$damage/capture.mjs" "$owner" "$RUNNER_TEMP/damage-witness.json"
test "$(sha256sum "$RUNNER_TEMP/damage38.json" | cut -d' ' -f1)" = '52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
test "$(sha256sum "$RUNNER_TEMP/damage-witness.json" | cut -d' ' -f1)" = 'e799dc77460e3ec119f80f75289a34c6b28de8a3589468c1d098dc4a11ed67d6'
python3 -B "$drive/capture.py" "$owner" "$RUNNER_TEMP/drive-witness.json"
python3 -B native/ios/solo/product-city-map/verify-host.py "$owner" "$RUNNER_TEMP/map-candidate" "$RUNNER_TEMP/corridor.json" "$RUNNER_TEMP/registry.json" "$RUNNER_TEMP/frame-witness.json" "$RUNNER_TEMP/population-witness.json" "$RUNNER_TEMP/traffic-witness.json" "$RUNNER_TEMP/asterion-facades" "$RUNNER_TEMP/damage38.json" "$RUNNER_TEMP/damage-witness.json" "$RUNNER_TEMP/drive-witness.json" | tee "$RUNNER_TEMP/host.log"
node "$drive/verify-rays.mjs" "$owner" "$RUNNER_TEMP/drive-witness.json" "$RUNNER_TEMP/host.log" | tee "$RUNNER_TEMP/rays.log"
grep -E '^ASHLEY_DAMAGE_DRIVE_RAY_PASS frames=1412 rays=[1-9][0-9]* intact=[1-9][0-9]* broken=[1-9][0-9]* shortened=[0-9]+ maxError=.+$' "$RUNNER_TEMP/rays.log"
grep -E '^ASHLEY_DAMAGE_DRIVE_HOST_PASS ticks=1409 sceneFrames=1412 archAnimated=[1-9][0-9]* shelterAnimated=[1-9][0-9]* comparisons=[1-9][0-9]* exact=[1-9][0-9]* maxPose=.+ activation=false$' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_PRESENTATION_RATE_CITY_PASS requested=30 actualTicks=240 observedOnly=90 matchedDraws=31 exactPhysics=true exactCamera=true exactMaterial=true realDrawable=false physicalDevice=false' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_PRESENTATION_RATE_CITY_PASS requested=60 actualTicks=240 observedOnly=60 matchedDraws=61 exactPhysics=true exactCamera=true exactMaterial=true realDrawable=false physicalDevice=false' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_EXPANDED_RELIC_ATOMIC_PICKUP_PASS realAtomic=true independentReopen=true staleRefused=true futureBits=true' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_EXPANDED_RELIC_FIRST_SOURCE_PASS id=21 rows=3 actualDrawPlan=true ticks=0 GPU=false physicalDevice=false' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_EXPANDED_RELIC_HOST_PASS originalID=21 tick=[1-9][0-9]* comparedTicks=[1-9][0-9]* badgeBefore=true badgeAfter=false unchangedControlBadge=true preDisplayNoWrites=true cleanTickIO=0 oldRunRefused=true restartPreserved=true futureBits=true reopened=true physicalDevice=false$' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_ASTERION_DRAWABLE_HOST_PASS simulatedReceiptOrders=2 actualTicks=240 observedOnly=80 matchedDraws=41 exactPhysics=true exactCamera=true noPreDisplayInput=true realDrawable=false physicalDevice=false' "$RUNNER_TEMP/host.log"
python3 -B "$product/verify-menu.py" "$owner" "$RUNNER_TEMP/candidate" | tee "$RUNNER_TEMP/menu.log"
grep -E '^ASHLEY_ASTERION_PRODUCT_MENU_PASS assertions=[1-9][0-9]* originalChoices=159 additionalPreview=1 offered=3 realModeOwner=true unavailableRefused=true directPractice=true assetIdentity=true noUIKit=true noGPU=true$' "$RUNNER_TEMP/menu.log"
grep -Fx 'ASHLEY_ASTERION_SHARED_SCENE_HOST_PASS frames=2461 terrainBatches=9562 facadeCalls=29653 streetPackets=2461 skyline=176282 traffic=4051 dynamicOmitted=654630 wetFrames=635 duplicateRefused=2461 activation=false' "$RUNNER_TEMP/host.log"
grep -Fx 'ASHLEY_ASTERION_CORE_HOST_PASS frames=2461 playerRows=12305 optics=2461 palms=2097 parkedRows=0 sky=2461 wetSky=635 kit=1200 custom=1200 stock=1261 sortOrders=1 activation=false' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_ASTERION_PARKED_SORT_PASS originalIds=6 colors=4 maxSphereError=.+ order=0,2,1,3 hiddenPreserved=true revealPreserved=true lateSeed=true$' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_ASTERION_DECOR_HOST_PASS frames=2461 railFrames=1926 railRows=6741 relicRows=798 glowRows=364412 airFrames=550 recoveredIndices=654630 actualDamage=false activation=false$' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_ASTERION_ORBITAL_HOST_PASS ticks=450 visibleFrames=435 hiddenFrames=16 selectedRows=2529 duplicateRefused=451 initialExact=true freshEntry=true continuousReturn=false activation=false$' "$RUNNER_TEMP/host.log"
grep -E '^ASHLEY_DAMAGE_HOST_PASS archive=38 static=160 street=1414 centerline=13 archSequences=2 wallFaces=748 fractures=608 nonFractures=140 originalMultipleExcluded=332 occupancy=9 restore=4 comparisons=[1-9][0-9]* maxError=.+ componentOnly=true activation=false$' "$RUNNER_TEMP/host.log"
python3 -B native/ios/solo/product-garage-entry/verify-menu.py "$RUNNER_TEMP/candidate" | tee "$RUNNER_TEMP/garage-menu.log"
grep -Fx 'ASHLEY_GARAGE_MENU_ENTRY_PASS checks=2528 sameCityLease=true staleRefused=true realDrainGate=true threeDriveOffers=true noUIKit=true' "$RUNNER_TEMP/garage-menu.log"
grep -Fx 'ASHLEY_GARAGE_ENTRY_STAGE_PASS orders=2 ticks=0 realFrozenOwner=true noInputGrant=true bodyFinish=true exactOrbit=true rollback=true staleRefused=true actualDrawable=false' "$RUNNER_TEMP/host.log"

grep -Fx 'ASHLEY_CITY_MAP_STAGE_PASS ticks=120 realParkedState=true sameSnapshot=true noImplicitResume=true oldRunRefused=true actualDrawable=false' "$RUNNER_TEMP/host.log"
bash native/ios/solo/product-city-map/verify-map.sh "$owner" "$RUNNER_TEMP/map-proof" | tee "$RUNNER_TEMP/map.log"
grep -Fx 'ASHLEY_CITY_MAP_LAYOUT_PASS layouts=70 nonoverlap=true closeTarget44=true square=true invalidRefused=true' "$RUNNER_TEMP/map.log"
grep -Fx 'ASHLEY_CITY_MAP_HOST_PASS positions=4921 labels=9842 viewports=9842 refusals=776 sourceGeometryExact=true hiddenSites=false noGPU=true' "$RUNNER_TEMP/map.log"
