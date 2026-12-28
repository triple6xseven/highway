#!/bin/sh
# Actual Mac source-seeded component localization; no production edits.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/ride.json" "$tmp/tire.json" "$tmp/TemporaryTireProbe.swift" "$tmp/tire-localization"; rmdir "$tmp"' EXIT
node "$core/ride/tests/generate-ride-oracle.mjs" --check "$tmp/ride.json"
node "$here/generate-tire-localization.mjs" "$tmp/ride.json" "$tmp/tire.json"
python3 "$here/prepare-native-probe.py" "$core/tires/PassTires.swift" "$tmp/TemporaryTireProbe.swift"
swiftc -O -swift-version 5 -parse-as-library \
    "$core/TickClock.swift" "$core/PassDrivetrain.swift" "$core/StockPassData.generated.swift" \
    "$core/tires/PassTires.swift" "$core/tires/StockPassTireData.generated.swift" \
    "$core/math/PinnedV8Angles.swift" "$tmp/TemporaryTireProbe.swift" "$here/TireLocalizationChecks.swift" -o "$tmp/tire-localization"
"$tmp/tire-localization" "$tmp/tire.json"
# Independent original-source one-ULP force sensitivity, after native evidence
# is logged. It cannot certify a Darwin result or cumulative parity.
node "$here/probe-one-ulp-force.mjs" "$tmp/tire.json"
