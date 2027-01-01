#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);module=$(realpath "$1");guards=$(realpath "$2")
echo "aabbc5b8a4478a0d9b9e535e6e3f92e04ed0a76d3e038c079ebf52187dbe8bad  $guards" | sha256sum -c
"${SWIFTC:-swiftc}" -use-ld=bfd -parse-as-library -swift-version 5 -I "$module" -L "$module" -lCity152 -Xlinker -rpath -Xlinker "$module" "$here/StageChecks.swift" "$guards" -o "$module/scene"
