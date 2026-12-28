#!/bin/bash
# Additive, offline CPU-only experiment. Never patches its checkout.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
frame=$here/..
world=$frame/../world
assets=$frame/../../renderer/assets/contract
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
swiftc=${SWIFTC:-swiftc}
python3 "$here/prepare_experiment.py" "$frame/CityFrameBinding.swift" "$tmp/Owners.swift"
flags=(-O -whole-module-optimization -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
owners=("$world/CityTileArchive.swift" "$assets/NativeAssetCatalog.swift" "$tmp/Owners.swift")
inputs=("$world/fixtures/HeliosOrbitalTiles.json" "$assets/catalog.v1.json" "$frame/fixtures/PalmPlacements.json")
# Unchanged existing frame test, rebound to the temporary descriptor owner:
# actual source matrices, staggered LOD+artifact replacement, stale lease /
# descriptor, invalid descriptor atomicity, foreign owner, cull and reentry.
sed 's/CityFrameBinding(/CachedCityFrameBinding(/g' "$frame/tests/CityFrameChecks.swift" > "$tmp/CandidateChecks.swift"
"$swiftc" "${flags[@]}" "${owners[@]}" "$tmp/CandidateChecks.swift" -o "$tmp/gate"
"$tmp/gate" "${inputs[@]}"
"$swiftc" "${flags[@]}" "${owners[@]}" "$here/PalmFrameBench.swift" -o "$tmp/bench"
"$swiftc" --version
for run in 1 2 3; do
  echo "CITY_FRAME_BENCH_PROCESS $run"
  "$tmp/bench" "${inputs[@]}"
done
# A wrong but otherwise admitted resource must be rejected in differential
# comparison before timing. Require the exact test failure, not compiler error.
python3 "$here/prepare_experiment.py" "$frame/CityFrameBinding.swift" "$tmp/Bad.swift" --corrupt-digest
"$swiftc" "${flags[@]}" "$world/CityTileArchive.swift" "$assets/NativeAssetCatalog.swift" "$tmp/Bad.swift" "$here/PalmFrameBench.swift" -o "$tmp/bad"
if "$tmp/bad" "${inputs[@]}" >"$tmp/bad.log" 2>&1; then
  echo 'corrupt cached digest unexpectedly passed' >&2; exit 1
fi
grep -Fq 'immutable resource, matrix or owner mismatch' "$tmp/bad.log" || { cat "$tmp/bad.log" >&2; exit 1; }
echo 'CITY_FRAME_BENCH_NEGATIVE_PASS corruptDigestProducedRealFrame=1 parityRejected=1 noTimingClaim=1'
