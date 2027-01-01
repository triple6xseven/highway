#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
graph="$1"; temp="$2"; mkdir -p "$temp"
python3 "$here/overlay.py" "$graph" "$temp/overlay"
python3 "$here/extract.py" "$temp/overlay" "$temp"
# Active branch syntax only; SDK/MetalKit qualification remains external.
"${SWIFTC:-swiftc}" -frontend -parse -DHIGHWAY_RESTRICTED_PRACTICE -DHIGHWAY_NATIVE_UNIFIED_X34 "$temp/overlay"/NativeRenderer.swift "$temp/overlay"/CanyonModeStageController.swift
echo BACKGROUND_ACTIVE_BRANCH_PARSE_PASS
cp "$here/Checks.swift" "$temp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$temp/modules" "$temp/NativeRenderCompletionHost.swift" "$graph/NativeStageModeCoordinator.swift" "$graph/PlaybackGate.swift" "$temp/Checks.swift" -o "$temp/check"
"$temp/check"
