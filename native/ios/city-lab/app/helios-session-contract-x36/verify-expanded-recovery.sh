#!/usr/bin/env bash
# Requires the separately reviewed X36 physical archive loader + source package
# in the same checkout (or pass the two reviewed sibling directories).
set -eu
q=$(cd "$(dirname "$0")" && pwd); world=$(cd "$q/../../world" && pwd); phys=$(cd "$q/../../../core/physics" && pwd)
loader=${1:-"$world/helios-archive-loader-x36"}; package=${2:-"$world/helios-expansion-data-x36"}; [ "$#" -le 2 ]
tmp=$(mktemp -d); trap 'rm -rf -- "$tmp"' EXIT
node "$q/verify-recovery-source.mjs" --write-oracle "$tmp/oracle.json"
python3 "$loader/make-helios-archive-overlay.py" "$tmp/archive.swift"
python3 "$q/make-checkpoint-overlay.py" "$tmp/checkpoint.swift"
swiftc -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 \
  "$tmp/archive.swift" "$tmp/checkpoint.swift" "$world/contact/CityContact.swift" \
  "$world/vehicle-support/CityVehicleSupport.swift" "$phys/math/PassReferenceTrig.swift" \
  "$q/CheckpointDomainChecks.swift" -o "$tmp/probe"
"$tmp/probe" "$package/terrain-helios-13.json" "$tmp/oracle.json"
# A numerically plausible fallback is dangerous: prove the expanded
# corpus rejects skipping a missing, cheaper source safety candidate.
python3 - "$tmp/checkpoint.swift" "$tmp/mutated.swift" <<'PY'
from pathlib import Path
import sys
a='if d<cost,try safe(x,z){'
s=Path(sys.argv[1]).read_text()
assert s.count(a)==1
Path(sys.argv[2]).write_text(s.replace(a,'if d<cost,((try? safe(x,z)) ?? false){',1))
PY
swiftc -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 \
  "$tmp/archive.swift" "$tmp/mutated.swift" "$world/contact/CityContact.swift" \
  "$world/vehicle-support/CityVehicleSupport.swift" "$phys/math/PassReferenceTrig.swift" \
  "$q/CheckpointDomainChecks.swift" -o "$tmp/mutated"
if "$tmp/mutated" "$package/terrain-helios-13.json" "$tmp/oracle.json" >"$tmp/log" 2>&1; then
  echo 'Missing-competitor mutation survived' >&2; exit 1
fi
grep -Fx 'X36_CHECKPOINT_FAIL: silently skipped a required source read' "$tmp/log"
echo 'X36_CHECKPOINT_FALLBACK_MUTATION_CAUGHT'
