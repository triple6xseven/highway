#!/usr/bin/env bash
set -euo pipefail
[[ $# == 0 || ( $# == 1 && ( "$1" == apple-sdk || "$1" == apple-gpu ) ) ]] || { echo 'verify.sh [apple-sdk|apple-gpu]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)"; city="$(cd "$q/../.."&&pwd)"; prev="$q/../helios-product-skyrail-relic-x42"; tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$q" "$tmp" <<'PY'
from pathlib import Path
from hashlib import sha256
import gzip,sys
q,t=map(Path,sys.argv[1:]);prev=q.parent/'helios-product-skyrail-relic-x42'
for file,raw,compressed,out in [
 (prev/'SourceInstances.v1.json.gz','403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45','96a316d8ef3fc8e3839b7be402088f1fe80999db6595582aef85eb256be3e6cb','source'),
 (q/'RelicControl.v1.json.gz','9243b48b1710bfa64ceb09d06b763e5efa91007927780fa984a991ff90fa5154','956c788937cc25d5ae981565e1c57120b2a20cfbc0bab964ee0c456d599c9a89','controls'),
 (q/'RelicSpinOracle.v1.bin.gz','15ddef397548ff99fd975df5a77df1a88952ac40481cd8902fb40b9432889cda','29661ee0dbc8f201bedd1906e0518f91d3ebec4b69ea2eeb0121f19cb273d080','spin'),
 (q/'RelicRaster.v1.rgba.gz','96d6ffddb6e9dd890871d0e72f8ef7778921a875b463f542bd98ad67de778dfd','cd2923dd51d675b94497324080461fe873d746c7cb317238ce1088768c520afc','raster')]:
    gz=file.read_bytes();assert sha256(gz).hexdigest()==compressed,file;data=gzip.decompress(gz);assert sha256(data).hexdigest()==raw,file;(t/out).write_bytes(data)
assert sha256((q/'RelicRaster.v1.json').read_bytes()).hexdigest()=='3b69f70012cc8e01a0049d217e71bbb08feefe570233f5daae497674a17e79b3'
for p,h in [('RelicVertex','405cbca99b610dfca1437b07a5463934dd7dd08fdd39403fcee918a90889d5dd'),('RelicFragment','dffb0590521202bc3aee87ec745f0e58571f733ed03d5cdcfa80ae0554e4e2ab')]:assert sha256(gzip.decompress((prev/(p+'.glsl.gz')).read_bytes())).hexdigest()==h
metal=(q/'Relic.metal').read_text();needle='float3 color=float3(tint[vid]);';assert metal.count(needle)==1;(t/'RelicNegative.metal').write_text(metal.replace(needle,'float3 color=float3(1.f);'))
PY
base=("$city/world/CityTileArchive.swift" "$city/../core/physics/math/PassReferenceTrig.swift" "$prev/CityHeliosRailRelic.swift" "$q/CityRelicSpinTrigX44.swift" "$q/CityRelicSelectionX44.swift" "$q/CityRelicMetalX44.swift" "$q/RelicSourceChecks.swift")
raster=("${base[@]}" "$q/RelicRasterChecks.swift" "$q/AppleRelicRasterChecks.swift")
sourceArgs=("$prev/AssetPack.v1.json" "$tmp/source" "$tmp/controls" "$tmp/spin")
rasterArgs=("$prev/AssetPack.v1.json" "$q/RelicRaster.v1.json" "$tmp/raster")
if [[ ${1:-host} == host ]];then
    "${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -parse-as-library -D X44_RELIC_SOURCE_CHECK "${base[@]}" -o "$tmp/check-source"
    "$tmp/check-source" "${sourceArgs[@]}"
    "${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -parse-as-library "${raster[@]}" -o "$tmp/check-raster"
    "$tmp/check-raster" "${rasterArgs[@]}"
else
    [[ $(uname -s) == Darwin ]] || { echo 'Real Apple SDK/Metal host required' >&2;exit 1; }
    xcodebuild -version;xcrun --sdk iphoneos --show-sdk-version
    xcrun --sdk iphoneos metal -fno-fast-math -c "$q/Relic.metal" -o "$tmp/iOS.air";xcrun --sdk iphoneos metallib "$tmp/iOS.air" -o "$tmp/iOS.metallib"
    xcrun --sdk iphoneos swiftc -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -parse-as-library -typecheck -module-cache-path "$tmp/iosmodules" -D X44_RELIC_SOURCE_CHECK "${base[@]}"
    xcrun --sdk iphoneos swiftc -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -parse-as-library -typecheck -module-cache-path "$tmp/iosmodules" "${raster[@]}"
    echo 'X44_RELIC_IPHONEOS_SDK Metal compiler and Swift leaf graph passed; no device claim'
    if [[ $1 == apple-gpu ]];then
        for shader in Relic RelicNegative;do
            path="$tmp/$shader.metal";if [[ $shader == Relic ]];then path="$q/Relic.metal";fi
            xcrun --sdk macosx metal -fno-fast-math -c "$path" -o "$tmp/$shader.air";xcrun --sdk macosx metallib "$tmp/$shader.air" -o "$tmp/$shader.metallib"
        done
        macargs=(-O -sdk "$(xcrun --sdk macosx --show-sdk-path)" -module-cache-path "$tmp/macmodules" -parse-as-library)
        xcrun --sdk macosx swiftc "${macargs[@]}" -D X44_RELIC_SOURCE_CHECK "${base[@]}" -o "$tmp/check-source";"$tmp/check-source" "${sourceArgs[@]}"
        xcrun --sdk macosx swiftc "${macargs[@]}" "${raster[@]}" -o "$tmp/check-raster";"$tmp/check-raster" "${rasterArgs[@]}" "$tmp/Relic.metallib"
    fi
fi
