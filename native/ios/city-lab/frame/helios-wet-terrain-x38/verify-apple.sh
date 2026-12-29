#!/bin/bash
set -euo pipefail
[[ $(uname -s) == Darwin ]] || { echo 'actual Apple SDK/Metal host required'; exit 2; }
[[ $# == 1 ]] || { echo 'argument: CityComposedVisualAssetsV1 root';exit 2; }
here=$(cd "$(dirname "$0")"&&pwd);assets=$(cd "$1"&&pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
gzip -dc "$here/SourceWetProbes.v1.json.gz" >"$tmp/probes.json"
gzip -dc "$here/ProbeResults.v1.json.gz" >"$tmp/results.json"
python3 "$here/shader_probes.py" "$tmp/wet-probe.metal"
node "$here/../terrain/visual-context-draw/make-context-shader.mjs" "$tmp/context.metal"
# Compile EXACT unchanged stock fragment as well as appended probe.
for sdk in iphoneos macosx;do
 xcrun --sdk "$sdk" metal -fno-fast-math -c "$tmp/wet-probe.metal" -o "$tmp/$sdk.air"
 xcrun --sdk "$sdk" metallib "$tmp/$sdk.air" -o "$tmp/$sdk.metallib"
 [[ -s "$tmp/$sdk.metallib" ]]
 xcrun --sdk "$sdk" metal -fno-fast-math -c "$tmp/context.metal" -o "$tmp/context-$sdk.air"
 xcrun --sdk "$sdk" metallib "$tmp/context-$sdk.air" -o "$tmp/context-$sdk.metallib"
 [[ -s "$tmp/context-$sdk.metallib" ]]
done
xcrun --sdk macosx swiftc -O -whole-module-optimization -parse-as-library "$here/WetProbeReference.swift" "$here/AppleWetProbeChecks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/probes.json" "$tmp/results.json" "$assets/CityPracticeAssets/textures/rough.bin" "$tmp/macosx.metallib"
