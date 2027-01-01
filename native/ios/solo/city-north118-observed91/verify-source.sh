#!/usr/bin/env bash
# Source-only evidence verification; no CI, native activation or heavy build.
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
# repo, exact typed118 descriptor, full collision-source JSON, old41, old48,
# selected wave48 flattened graph, previous rectangle oracle dir, previous
# null oracle JSON, prior light45 oracle, prior Wave48 street/wall fixtures,
# exact prior route table, east-clean48 and Orbital115 original prefix tapes.
repo=$1; cat=$2; source=$3; old41=$4; old48=$5; graph=$6; rect=$7; null=$8; light=$9; pstreet=${10}; pwall=${11}; prior=${12}; east=${13}; west=${14}
# Caller should set workspace-backed TMPDIR when concurrent builds run.
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 -B "$here/prepare-route-source.py" "$repo" "$tmp/source-pair"
node "$here/generate-fixed-routes.mjs" "$tmp/source-pair/original" "$cat" "$east" "$west" "$tmp/fixed" "$here/fixed-plans.json"
node "$here/verify-routes.mjs" "$tmp/source-pair" "$cat" "$tmp/fixed" "$tmp/replay"
cmp "$tmp/replay/summary.json" "$here/OriginalContinuousRouteSummary.generated.json"
node "$here/null-order.mjs" "$tmp/source-pair/original" "$cat" "$null" "$tmp/null-order.json"
node "$here/street-witness.mjs" "$tmp/source-pair/original" "$cat" "$source" "$light" "$tmp/street-witness.json"
python3 -B "$here/ledger.py" "$cat" "$source" "$old41" "$old48" "$graph" "$rect" "$tmp/null-order.json" "$tmp/street-witness.json" "$light" "$pstreet" "$pwall" "$tmp/replay/summary.json" "$prior" "$tmp/ledger.json"
gzip -dc "$here/North118OrderedCoverage.generated.json.gz" | cmp - "$tmp/ledger.json"
python3 -B "$here/observed91.py" "$cat" "$tmp/ledger.json" "$old48" "$source" "$tmp/subset91.json"
cmp "$tmp/subset91.json" "$here/CityObserved91Capabilities.generated.json"
