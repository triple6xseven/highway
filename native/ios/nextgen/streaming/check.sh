#!/bin/sh
set -eu
here="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
"${SWIFTC:-swiftc}" -O -warnings-as-errors "$here/SceneStream.swift" "$here/tests/main.swift" -o "$tmp/stream"
"$tmp/stream"
