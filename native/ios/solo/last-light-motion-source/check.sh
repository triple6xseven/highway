#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
if [ "$#" != 2 ]; then echo "usage: check.sh ASHLEY_REPO SOURCE_PINS.json" >&2; exit 2; fi
repo=$(cd "$1"&&pwd); pins=$2
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(cd "$here"&&sha256sum -c SHA256SUMS)
base="$repo/native/ios/solo/last-light"
(cd "$base"&&sha256sum -c "$here/BASE-SHA256SUMS")
echo "5d2ffa91ba6d77db64187b657baaa0b0aa3897ce8b8ab44788b84570674d13e7  $pins" | sha256sum -c -
node "$here/capture.mjs" "$repo" "$pins" "$tmp/tape.json"
echo "04319a458632ab5162d61d85caf2207781774342e24b4984e51ee342408906ba  $tmp/tape.json" | sha256sum -c -
opts=(-swift-version 5 -O)
"${SWIFTC:-swiftc}" "${opts[@]}" -module-cache-path "$tmp/cache"  "$base/NativeLightNodes.generated.swift" "$base/NativeLightCourse.swift" "$base/NativeLightHeat.swift" "$base/NativeLightRound.swift"  "$here/NativeLightMotionCoordinator.swift" "$here/Checks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/tape.json" > "$tmp/receipt.log"
cmp "$here/host-result.log" "$tmp/receipt.log"
cat "$tmp/receipt.log"
