#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mode=${1:---host}
files=("$here/VehicleVoice.swift" "$here/VehicleVoice.generated.swift" "$here/VehicleRoadAudio.swift" "$here/VehicleAudioSession.swift" "$here/VehicleAudioDSP.swift" "$here/VehicleAudioSource.swift")
node "$here/tests/source-oracle.mjs" "$tmp/oracle.json"
case "$mode" in
--host)
    opts=()
    if [[ $(uname -s) == Linux ]];then opts+=(-use-ld=lld);fi
    "${SWIFTC:-swiftc}" -swift-version 5 -O -module-cache-path "$tmp/cache" "${opts[@]}" "${files[@]}" "$here/tests/VehicleAudioChecks.swift" -o "$tmp/oracle"
    "$tmp/oracle" "$tmp/oracle.json"
    "${SWIFTC:-swiftc}" -swift-version 5 -O -module-cache-path "$tmp/cache" "${opts[@]}" "${files[@]}" "$here/tests/VehicleAudioRenderChecks.swift" -o "$tmp/render"
    "$tmp/render"
    ;;
--apple|--sdk)
    [[ $(uname -s) == Darwin ]]
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -whole-module-optimization -parse-as-library -emit-object -module-cache-path "$tmp/cache" -sdk "$sdk" -target arm64-apple-ios16.0 "${files[@]}" -o "$tmp/audio.o"
    file "$tmp/audio.o" |grep -E 'Mach-O 64-bit object arm64'
    echo VEHICLE_AUDIO_IPHONEOS_OBJECT_PASS
    if [[ $mode == --apple ]];then
        xcrun --sdk macosx swiftc -swift-version 5 -O -parse-as-library -module-cache-path "$tmp/mac" "${files[@]}" "$here/tests/AppleAudioChecks.swift" -o "$tmp/av"
        "$tmp/av"
    fi
    ;;
*) echo 'verify.sh --host | --sdk | --apple';exit 2;;
esac
