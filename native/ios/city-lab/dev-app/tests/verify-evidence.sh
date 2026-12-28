#!/bin/bash
set -euo pipefail
d=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
"${SWIFTC:-swiftc}" -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" \
    "$d/CityDevRuntimeEvidence.swift" "$d/tests/CityDevEvidenceChecks.swift" -o "$tmp/evidence"
"$tmp/evidence"
