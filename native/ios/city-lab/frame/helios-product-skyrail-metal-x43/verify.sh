#!/usr/bin/env bash
set -euo pipefail
[[ $# == 0 || ( $# == 1 && ( "$1" == apple-sdk || "$1" == apple-gpu ) ) ]] || { echo 'verify.sh [apple-sdk|apple-gpu]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)"; city="$(cd "$q/../.."&&pwd)"; prev="$q/../helios-product-skyrail-relic-x42"; tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$q" "$tmp" <<'PY'
from pathlib import Path
from hashlib import sha256
import gzip,sys,json
q,t=map(Path,sys.argv[1:]);m=(q/'SkyRailRaster.v1.json').read_bytes();assert sha256(m).hexdigest()=='0264955291a505d4d1db94216a11a1de490db840562178d503fb7183201ff960'
gz=(q/'SkyRailRaster.v1.rgba.gz').read_bytes();assert sha256(gz).hexdigest()=='0fae6f3e12c20ae95f9d3974fc14cc4a2e42f2e686736a72f23d79f095c1d7f0'
raw=gzip.decompress(gz);assert sha256(raw).hexdigest()=='3b06649f0d4f645b8f1eee1068b76f2fcc7286aeb39044e8d79f7b0d7e693105';(t/'raster').write_bytes(raw)
prev=q.parent/'helios-product-skyrail-relic-x42'
for p,h in [('SkyRailVertex','94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db'),('SkyRailFragment','a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7')]:assert sha256(gzip.decompress((prev/(p+'.glsl.gz')).read_bytes())).hexdigest()==h
metal=(q/'SkyRail.metal').read_text();needle='paint*=instances[i+4].rgb;';assert metal.count(needle)==1
(t/'SkyRailNegative.metal').write_text(metal.replace(needle,'paint*=float3(1.f);'))
PY
src=("$city/world/CityTileArchive.swift" "$city/../core/physics/math/PassReferenceTrig.swift" "$prev/CityHeliosRailRelic.swift" "$q/CitySkyRailDrawPlanX43.swift" "$q/CitySkyRailMetalX43.swift" "$q/SkyRailRasterChecks.swift" "$q/AppleSkyRailRasterChecks.swift")
if [[ ${1:-host} == host ]];then
    "${SWIFTC:-swiftc}" -O -module-cache-path "$tmp/modules" -parse-as-library "${src[@]}" -o "$tmp/check"
    "$tmp/check" "$prev/AssetPack.v1.json" "$q/SkyRailRaster.v1.json" "$tmp/raster"
else
    [[ $(uname -s) == Darwin ]] || { echo 'Real Apple SDK/Metal host required' >&2;exit 1; }
    xcodebuild -version; xcrun --sdk iphoneos --show-sdk-version
    xcrun --sdk iphoneos metal -fno-fast-math -c "$q/SkyRail.metal" -o "$tmp/iOS.air"
    xcrun --sdk iphoneos metallib "$tmp/iOS.air" -o "$tmp/iOS.metallib"
    xcrun --sdk iphoneos swiftc -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -target arm64-apple-ios16.0 -parse-as-library -typecheck -module-cache-path "$tmp/iosmodules" "${src[@]}"
    echo 'X43_SKYRAIL_IPHONEOS_SDK Metal compiler and Swift leaf graph passed; no device claim'
    if [[ $1 == apple-gpu ]];then
        for shader in SkyRail SkyRailNegative;do
            path="$tmp/$shader.metal";if [[ $shader == SkyRail ]];then path="$q/SkyRail.metal";fi
            xcrun --sdk macosx metal -fno-fast-math -c "$path" -o "$tmp/$shader.air"
            xcrun --sdk macosx metallib "$tmp/$shader.air" -o "$tmp/$shader.metallib"
        done
        xcrun --sdk macosx swiftc -O -sdk "$(xcrun --sdk macosx --show-sdk-path)" -module-cache-path "$tmp/macmodules" -parse-as-library "${src[@]}" -o "$tmp/check"
        "$tmp/check" "$prev/AssetPack.v1.json" "$q/SkyRailRaster.v1.json" "$tmp/raster" "$tmp/SkyRail.metallib"
    fi
fi
