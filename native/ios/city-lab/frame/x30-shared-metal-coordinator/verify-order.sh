#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
swift=${SWIFTC:-swiftc}
"$swift" -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$here/CityX30SharedPassTransaction.swift" "$here/SharedPassHostChecks.swift" -o "$tmp/check"
"$tmp/check"
