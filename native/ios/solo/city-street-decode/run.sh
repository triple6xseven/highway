#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
graph=$1;owner=$(realpath "$2");mesh=$3
root="$owner/native/ios/city-lab/frame"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 "$here/make-host.py" "$graph" "$tmp/host"
gzip -cd "$root/helios-product-visual-admission-x41/SourceDynamic.v1.json.gz" > "$tmp/source.json"
gzip -cd "$root/helios-product-street-x44/SourceStreetViews.v1.json.gz" > "$tmp/oracle.json"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -D HIGHWAY_STREET_DAMAGE_HOST_ONLY "$tmp/host/"*.swift "$here/Checks.swift" -o "$tmp/check"
"$tmp/check" "$tmp/source.json" "$tmp/oracle.json" "$root/helios-product-street-x44" "$mesh"
