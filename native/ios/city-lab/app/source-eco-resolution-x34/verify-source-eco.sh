#!/bin/bash
set -euo pipefail
q=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$q/source-eco-oracle.mjs" "$tmp/original.json"
swift=${SWIFTC:-swiftc}
build(){ "$swift" -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$1" "$q/SourceEcoResolutionChecks.swift" -o "$2"; }
build "$q/CitySourceEcoResolution.swift" "$tmp/positive"
"$tmp/positive" "$tmp/original.json"
sed 's/min(1.1,sourcePixels)/min(3.0,sourcePixels)/' "$q/CitySourceEcoResolution.swift" > "$tmp/mutant.swift"
build "$tmp/mutant.swift" "$tmp/mutant"
ulimit -c 0 || true
if "$tmp/mutant" "$tmp/original.json" >"$tmp/mutant.log" 2>&1;then echo 'wrong retina surface admitted' >&2;exit 1;fi
grep -Fq 'mismatch' "$tmp/mutant.log"
echo 'X34_SOURCE_ECO_MUTANT_RED retinaScale'
python3 "$q/make-surface-overlay.py" "$tmp/CityPracticeSurface.swift"
