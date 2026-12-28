#!/bin/sh
# Host-only bit verification; not the integrated native ride gate.
# Exact Node 24.24.0 / V8 13.6.233.17-node.66 required.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/ride.json" "$tmp/angles.tsv" "$tmp/angle-checks"; rmdir "$tmp"' EXIT
node "$core/ride/tests/generate-ride-oracle.mjs" --check "$tmp/ride.json"
node "$here/generate-angles.mjs" "$tmp/ride.json" "$tmp/angles.tsv"
swiftc -O -swift-version 5 -parse-as-library \
  "$here/../PinnedV8Angles.swift" "$here/AngleChecks.swift" -o "$tmp/angle-checks"
"$tmp/angle-checks" "$tmp/angles.tsv"
