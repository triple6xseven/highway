#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); module=$(realpath "$1")
"${SWIFTC:-swiftc}" -use-ld=bfd -parse-as-library -swift-version 5 -I "$module" -L "$module" -lCity152 -Xlinker -rpath -Xlinker "$module" "$here/StageChecks.swift" "$here/ContactChecks.swift" -o "$module/stage"
