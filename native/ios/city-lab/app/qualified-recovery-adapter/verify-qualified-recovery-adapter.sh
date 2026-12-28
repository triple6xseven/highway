#!/bin/bash
# Actual X28 developer-only portable stage/input/event handoff; no GPU/UIView.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
app="$here/..";city="$app/..";stage="$city/stage";world="$city/world";frame="$city/frame";replay="$city/visual-replay";terrain="$frame/terrain";stock="$terrain/metal";composite="$frame/composite-metal";package="$city/package";input="$city/../platform/input"
root=$(CDPATH= cd -- "$city/../../.." && pwd);renderer="$city/../renderer";assets="$renderer/assets/contract";pack="$assets/palm-pack";palm="$pack/metal";pose="$frame/vehicle-pose";draw="$frame/vehicle-draw";chase="$frame/chase-camera"
if [[ $# != 5 && $# != 6 ]];then echo 'usage: verify-qualified-recovery-adapter.sh X25-bundle X26-authority.json legacy-package advanced-package stock-source.json [--negative-controls]' >&2;exit 2;fi
bundle=$1;authority=$2;legacy=$3;advanced=$4;stockSource=$5;mode=${6:---host}
[[ "$mode" == --host || "$mode" == --negative-controls ]]
python3 "$world/platform-qualification/qualify.py" verify-bundle "$bundle"
python3 "$package/prepare_city_assets.py" verify "$legacy"
python3 "$package/advanced-v1/prepare_advanced_city_assets.py" verify "$advanced"
python3 - "$authority" "$stockSource" "$root" <<'PY'
import hashlib,pathlib,sys
for name,size,sha in ((sys.argv[1],2944919,'1c834ed255f2042715a00be41d157e0b865a468bf4fe98de38588517e1a8474b'),(sys.argv[2],19978,'edc5428b3aa3cd673fa989e988f4b942bfaa8412c264c07f80992677683cc274')):
    p=pathlib.Path(name)
    if p.is_symlink() or not p.is_file() or p.stat().st_size != size or hashlib.sha256(p.read_bytes()).hexdigest()!=sha:
        raise SystemExit('invalid exact X28 source witness: '+p.name)
root=pathlib.Path(sys.argv[3]);p=root/'native/ios/city-lab/world/platform-qualification/swift-sha256.txt'
rows=[line.split('  ') for line in p.read_text().splitlines()]
if len(rows)!=33 or len({rel for _,rel in rows})!=33: raise SystemExit('canonical compile list drift')
for sha,rel in rows:
    file=root/rel
    if pathlib.Path(rel).is_absolute() or '..' in pathlib.Path(rel).parts or file.is_symlink() or not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest()!=sha:
        raise SystemExit('canonical owner source hash drift: '+rel)
if not rows[-1][1].endswith('/vehicle-session/tests/CityVehicleSessionChecks.swift'):raise SystemExit('canonical test entry drift')
print('CITY_X28_SOURCE_SEALS_PASS exact X25 bundle, X26 authority, stock source, both packages and 33 owner source files')
PY
sourceFiles=()
while read -r sha rel; do
    [[ "$rel" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
    sourceFiles+=("$root/$rel")
done < "$world/platform-qualification/swift-sha256.txt"
[[ ${#sourceFiles[@]} == 32 ]]
visualFiles=("$renderer/NativeRendererMath.swift" "$pose/CityVehiclePose.swift" "$assets/NativeAssetCatalog.swift" "$frame/CityFrameBinding.swift" "$terrain/CityTerrainPack.swift" "$pack/NativePalmPack.swift" "$pack/NativePalmInstance.swift" "$palm/NativePalmDrawContract.swift" "$replay/CityVisualReplay.swift" "$stock/CityStockTerrainContract.swift" "$composite/CityCompositeAdmission.swift" "$draw/CityVehicleDrawContract.swift" "$chase/CityChaseWorld.swift" "$chase/CityChaseCamera.swift" "$composite/CitySharedChaseView.swift" "$frame/live-material-qualification/CityLiveClearMaterial.swift")
otherFiles=("$package/CityPracticeResourceBundle.swift" "$package/advanced-v1/CityPracticeAdvancedResourcesV1.swift" "$app/CityPracticeFrameEvents.swift" "$app/CityPracticeInputBinding.swift" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift" "$input/surface/ArrowTouchDispatch.swift" "$stock/tests/StockTerrainFixture.swift")
case "$(uname -s)" in Darwin) swift=$(xcrun --sdk macosx -f swiftc);; Linux) [[ "$(uname -m)" == x86_64 ]];swift=${SWIFTC:-swiftc};; *) exit 2;; esac
"$swift" --version
printf 'CITY_X28_HOST system=%s arch=%s; no Metal API/device\n' "$(uname -s)" "$(uname -m)"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM;ulimit -c 0 || true
compile() {
    "$swift" -O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library \
      -D HIGHWAY_ASSET_CONTRACT_HOST_ONLY -D HIGHWAY_PALM_PACK_HOST_ONLY -D HIGHWAY_CITY_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY \
      -D HIGHWAY_STOCK_TERRAIN_HOST_ONLY -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_CHASE_VIEW -D HIGHWAY_CITY_CHASE_HOST_ONLY \
      "${sourceFiles[@]}" "${visualFiles[@]}" "${otherFiles[@]}" "$stage/CityPracticeStage.swift" "$1" "$here/QualifiedRecoveryAdapterChecks.swift" -o "$2"
}
run() { "$1" "$bundle/oracle-recover.json" "$authority" "$legacy" "$advanced" "$stockSource"; }
compile "$here/CityQualifiedRecoveryAdapter.swift" "$tmp/checks"
run "$tmp/checks"
if [[ "$mode" == --negative-controls ]];then
    mutate() {
        name=$1;edit=$2;witness=$3
        sed "$edit" "$here/CityQualifiedRecoveryAdapter.swift" > "$tmp/$name.swift"; ! cmp -s "$here/CityQualifiedRecoveryAdapter.swift" "$tmp/$name.swift"
        compile "$tmp/$name.swift" "$tmp/$name"
        if run "$tmp/$name" >"$tmp/$name.log" 2>&1;then echo "Unexpected City Recover adapter mutant green: $name" >&2;exit 1;fi
        grep -Fq "$witness" "$tmp/$name.log" || { cat "$tmp/$name.log" >&2;exit 1; }
        echo "CITY_X28_ADAPTER_MUTANT_REJECTED $name: $witness"
    }
    mutate preemptiveCut '/func recover(_ receipt/,/return committed/{s/let committed=try stage.recover(receipt,run:captured)/cut();let committed=try stage.recover(receipt,run:captured)/;}' 'foreign receipt must preserve actual held input, event and timestamp'
    mutate lostEventCut 's/input.revoke();events.stop();previousTimestamp=nil/input.revoke();previousTimestamp=nil/' 'successful Recover must revoke app run and old observations'
    mutate lostInputCut 's/input.revoke();events.stop();previousTimestamp=nil/events.stop();previousTimestamp=nil/' 'actual Recover clears raw holds, Gas Lock and adapter time'
    mutate lostPendingCustody 's/input.revoke();events.stop();previousTimestamp=nil/input.revoke();events=CityPracticeFrameEvents();previousTimestamp=nil/' 'successful Recover must retain exact old pending terminal'
    mutate resumeBeforeTerminal '/private var canResume:Bool/,/switch stage.readout.phase/{s/events.run==nil,events.pending==nil,input.run==nil/events.run==nil,input.run==nil/;};/func resume()throws/,/guard canResume/{s/guard events.pending==nil else{throw Failure.terminalPending}/()/;}' 'explicit Resume must reject while exact old terminal pending'
fi
