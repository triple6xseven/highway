#!/bin/sh
# Portable actual UI-state/export implementation, not GPU proof or iOS build.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
policy=${HIGHWAY_X31_PROOF_POLICY:-"$here/../../proof/CityX31ProofPolicy.swift"}
archive="$here/../../../world/CityTileArchive.swift"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT HUP INT TERM; ulimit -c 0 || true
compile(){ swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$archive" "$policy" "$@" "$here/CityMetalProofUIChecks.swift"; }
mkdir -p "$tmp/good" "$tmp/mutant"
compile "$here/../CityMetalProofState.swift" -o "$tmp/check"
"$tmp/check" "$tmp/good"
python3 "$here/check-png.py" "$tmp/good"
# Actual compiled mutant: remove the raw BGRA hash comparison (same bytes,
# count and colour metrics but wrong encoded channels must fail admission).
sed 's/guard CityArchiveDigest.hex(bgra)==pixelSHA256/guard true/' "$here/../CityMetalProofState.swift" > "$tmp/mutant.swift"
compile "$tmp/mutant.swift" -o "$tmp/bad"
if "$tmp/bad" "$tmp/mutant" > "$tmp/bad.log" 2>&1; then echo 'digest-removal mutant admitted' >&2;exit 1;fi
echo 'Actual compiled UI digest-removal mutant rejected'
# Actual compiled channel-order mutant: capture succeeds, but independent
# PNG byte-level decode must red; no fake preview/hash matches.
sed 's/scan\[b\]=p\[a+2\]/scan[b]=p[a]/' "$here/../CityMetalProofState.swift" > "$tmp/png-mutant.swift"
compile "$tmp/png-mutant.swift" -o "$tmp/png-bad"
"$tmp/png-bad" "$tmp/mutant"
if python3 "$here/check-png.py" "$tmp/mutant" >"$tmp/png-bad.log" 2>&1; then echo 'PNG channel mutant admitted' >&2;exit 1;fi
echo 'Actual compiled PNG channel-order mutant rejected by independent decoder'
