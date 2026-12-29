#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-finish.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
node "$here/source-finish-oracle.mjs" "$tmp/oracle.json"
if [ "$(uname -s)" = Darwin ]; then set --; else set -- -use-ld=lld; fi
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/cache" "$@" "$here/../NativeVehicleFinish.swift" "$here/NativeVehicleFinishChecks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/oracle.json"
