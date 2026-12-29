#!/bin/bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
ios=$(cd "$here/../../.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
swift=${SWIFTC:-swiftc}
"$swift" -O -module-cache-path "$work/swiftmods" "$here/NativeModeSwitchOwner.swift" "$ios/platform/PlaybackGate.swift" "$ios/platform/stage/NativeStageModeCoordinator.swift" "$here/tests/NativeModeSwitchChecks.swift" -o "$work/checks"
"$work/checks"
python3 "$here/make-mode-overlays.py" "$work/one"
python3 "$here/make-mode-overlays.py" "$work/two"
diff -rq "$work/one" "$work/two"
# Parse with the exact compile conditions. Linux lacks UIKit/Metal SDK and
# does not typecheck or link the iPhone app in these candidate overlays.
"$swift" -frontend -parse -D HIGHWAY_NATIVE_UNIFIED_X34 -D HIGHWAY_RESTRICTED_PRACTICE -D HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW "$here/UnifiedNativeModeApplication.swift" "$work/one/CanyonModeStageController.swift" "$work/one/CityModeStageController.swift" "$work/one/preview-adapter/CityPracticeStageAdapter.swift"
python3 "$here/tests/check-source-join.py" "$work/one"
