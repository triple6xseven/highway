#!/bin/sh
# Host-only bit verification; not the integrated native ride gate.
# Exact Node 24.24.0 / V8 13.6.233.17-node.66 required.
set -eu
reference=${1:-linux-x64-separate}
case "$reference" in
  linux-x64-separate|mac-arm64-contracted) ;;
  *) echo 'Usage: verify-angles.sh linux-x64-separate|mac-arm64-contracted' >&2; exit 2 ;;
esac
[ "$#" -le 1 ] || exit 2
# This gate checks live V8 outputs for an intentionally selected provenance.
# Neither the solver nor its math module chooses a mode from host/device
# architecture. A mismatch between selected mode and observed oracle fails.
node -e 'const m=process.argv[1];const ok=m==="linux-x64-separate"?process.platform==="linux"&&process.arch==="x64":process.platform==="darwin"&&process.arch==="arm64";if(!ok){console.error("selected reference does not match the observed Node platform/architecture: "+m);process.exit(2)}' "$reference"
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/ride.json" "$tmp/angles.tsv" "$tmp/angle-checks" "$tmp/angle-debug"; rmdir "$tmp"' EXIT
node "$core/ride/tests/generate-ride-oracle.mjs" --check "$tmp/ride.json"
node "$here/generate-angles.mjs" "$tmp/ride.json" "$tmp/angles.tsv"
swiftc --version >&2
swiftc -O -swift-version 5 -parse-as-library \
  "$here/../PinnedV8Angles.swift" "$here/AngleChecks.swift" -o "$tmp/angle-checks"
echo 'ANGLE GATE: -O (required)' >&2
if "$tmp/angle-checks" "$tmp/angles.tsv" "$reference"; then
  exit 0
else
  optimized_status=$?
fi
# Same immutable corpus, a deliberately different compiler optimization
# mode only after a complete optimized bit mismatch. Even a debug PASS
# cannot turn the required optimized gate into success.
if [ "$optimized_status" -eq 3 ]; then
  echo 'ANGLE DIAGNOSTIC: -Onone on the same vectors (required -O already failed)' >&2
  if swiftc -Onone -swift-version 5 -parse-as-library \
    "$here/../PinnedV8Angles.swift" "$here/AngleChecks.swift" -o "$tmp/angle-debug"; then
    if "$tmp/angle-debug" "$tmp/angles.tsv" "$reference"; then debug_status=0; else debug_status=$?; fi
    echo "ANGLE DIAGNOSTIC: optimized=$optimized_status unoptimized=$debug_status" >&2
  else
    echo 'ANGLE DIAGNOSTIC: unoptimized compilation failed' >&2
  fi
fi
exit "$optimized_status"
