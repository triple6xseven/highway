#!/bin/bash
# New qualification only. No app, sign, install, dispatch, or production renderer change.
set -euo pipefail
[[ $# == 1 || $# == 2 ]] || exit 64
mode=$1
here=$(cd "$(dirname "$0")" && pwd)
transaction=${X30_TRANSACTION:-"$here/../x30-shared-metal-coordinator/CityX30SharedPassTransaction.swift"}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
[[ -f "$transaction" ]] || { echo 'Missing actual shared-pass transaction source' >&2; exit 64; }
case "$mode" in
--host)
    [[ $# == 2 ]]
    python3 "$here/verify-fixture-archive.py" "$2" "$tmp/fixture"
    # Actual source owner validates the complete original 14 visual package.
    python3 "$here/../../package/prepare_city_assets.py" verify "$tmp/fixture/CityPracticeAssets"
    # The archive has physical source leaves separately under the traffic
    # fixture, not an already qualified advanced physical package. Bind
    # those exact bytes to the original owner names and invoke its checker.
    mkdir "$tmp/CityPracticeAdvancedAssetsV1"
    cp "$tmp/fixture/TrafficMaterialQualification/west.json" "$tmp/CityPracticeAdvancedAssetsV1/terrain-west.json"
    cp "$tmp/fixture/TrafficMaterialQualification/registry.json" "$tmp/CityPracticeAdvancedAssetsV1/traffic-registry.json"
    python3 "$here/../../package/advanced-v1/prepare_advanced_city_assets.py" verify "$tmp/CityPracticeAdvancedAssetsV1"
    cc=${SWIFTC:-swiftc}
    "$cc" -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
      "$transaction" "$here/CompositionEvidence.swift" "$here/HostChecks.swift" -o "$tmp/host"
    "$tmp/host"
    # Real checked source copy with reversed opaque order; the independent
    # positive trace must now fail, not merely a fabricated bad receipt.
    python3 - "$transaction" "$tmp/reversed.swift" <<'PYMUTANT'
from pathlib import Path
import sys
source = Path(sys.argv[1]).read_text()
old = 'let b = try valid(movingTraffic(encoder))\n        let c = try valid(streetOpaque(encoder))'
new = 'let c = try valid(streetOpaque(encoder))\n        let b = try valid(movingTraffic(encoder))'
assert source.count(old) == 1, 'transaction mutation site drift'
Path(sys.argv[2]).write_text(source.replace(old, new))
PYMUTANT
    "$cc" -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
      "$tmp/reversed.swift" "$here/CompositionEvidence.swift" "$here/HostChecks.swift" -o "$tmp/reversed"
    ulimit -c 0
    if "$tmp/reversed" >"$tmp/reversed.log" 2>&1; then
        echo 'reversed opaque transaction mutant unexpectedly passed' >&2; exit 1
    fi
    grep -F 'traceMismatch' "$tmp/reversed.log" >/dev/null
    python3 - "$2" "$tmp/corrupt.tar.gz" <<'PYARCHIVE'
from pathlib import Path
import sys
archive=bytearray(Path(sys.argv[1]).read_bytes());archive[len(archive)//2]^=1
Path(sys.argv[2]).write_bytes(archive)
PYARCHIVE
    if python3 "$here/verify-fixture-archive.py" "$tmp/corrupt.tar.gz" "$tmp/bad-fixture" >"$tmp/archive-negative.log" 2>&1; then
        echo 'foreign fixture archive unexpectedly passed' >&2; exit 1
    fi
    grep -Fx 'foreign X29 fixture archive' "$tmp/archive-negative.log" >/dev/null
    test ! -e "$tmp/bad-fixture"
    echo 'X30_QA_NEGATIVES_PASS actual transaction reversed opaque source mutant and one-bit archive corruption'
    ;;
--iphoneos)
    [[ $# == 1 && "$(uname -s)" == Darwin ]] || { echo 'Requires an actual Apple SDK; no SDK verification performed' >&2; exit 69; }
    sdk=$(xcrun --sdk iphoneos --show-sdk-path)
    xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios18.0 -sdk "$sdk" \
      "$transaction" "$here/CompositionEvidence.swift" "$here/MetalTarget.swift"
    xcrun --sdk iphoneos metal -fno-fast-math -c "$here/CompositionProbe.metal" -o "$tmp/Probe.air"
    xcrun --sdk iphoneos metallib "$tmp/Probe.air" -o "$tmp/Probe.metallib"
    test -s "$tmp/Probe.metallib"
    echo 'X30_QA_IPHONEOS_SDK_OK helper typecheck + probe metallib only; no actual GPU'
    ;;
--macos-metal)
    [[ $# == 1 && "$(uname -s)" == Darwin ]] || { echo 'Requires an actual Mac Metal device; no GPU verification performed' >&2; exit 69; }
    xcrun --sdk macosx metal -fno-fast-math -c "$here/CompositionProbe.metal" -o "$tmp/Probe.air"
    xcrun --sdk macosx metallib "$tmp/Probe.air" -o "$tmp/Probe.metallib"
    xcrun --sdk macosx swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" \
      "$transaction" "$here/CompositionEvidence.swift" "$here/MetalTarget.swift" "$here/MetalProbeChecks.swift" -o "$tmp/metal"
    "$tmp/metal" "$tmp/Probe.metallib"
    ;;
*) exit 64 ;;
esac
