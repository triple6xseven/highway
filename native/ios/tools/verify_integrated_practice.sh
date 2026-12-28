#!/bin/sh
# Qualification for this isolated combined source candidate (not a release).
# The exact Linux reference corpus and Apple actual-host checks are separate.
set -eu
ios=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
root=$(CDPATH= cd -- "$ios/../.." && pwd)
mode=${1:---linux-host}
case "$mode" in
    --linux-host) { [ "$(uname -s)" = Linux ] && [ "$(uname -m)" = x86_64 ]; } || { echo "Linux x64 required" >&2; exit 2; } ;;
    --apple-host) [ "$(uname -s)" = Darwin ] || { echo "Apple host required" >&2; exit 2; } ;;
    *) echo "Usage: $0 [--linux-host|--apple-host]" >&2; exit 2 ;;
esac
# Freeze the current actual app/renderer + UI/log/provenance owners for this
# nonactivated integration. Any future app activation needs separate review
# and deliberate update of this candidate-only guard.
while read -r expected path; do
    actual=$(git -C "$root" hash-object "$path")
    [ "$actual" = "$expected" ] || { echo "Original owner changed: $path" >&2; exit 1; }
done <<'FILES'
8664dd7389a33f4e37ca136e085a4e4511eb3f37 native/ios/platform/HighwayNativeApp.swift
c045c500d3d641f45a5ed52e9bd4285947870336 native/ios/renderer/NativeRenderer.swift
8fa39daacd708e23da1c0ba7a1c59805ae97b07a native/ios/platform/stage/tests/ui/HighwayNativePracticeUITests.swift
f27c4d2b8bc5b76dee9c82edd9369e159eeeb8b0 native/ios/platform/stage/diagnostics/NativePracticeDiagnostics.swift
a3013564972b6c36bb98520a949dd7f757fbe6a2 native/ios/platform/stage/diagnostics/tests/PracticeDiagnosticsChecks.swift
c181b9fe8ca650281fbc0b8a6aef309d5c6d307b native/ios/tools/stamp_native_source.py
5a5924d0e736a18f17d8731bb5cf925eee46d1ea native/ios/tools/test_stamp_native_source.py
FILES
python3 "$ios/tools/generate_project.py" --check
python3 "$ios/tools/generate_project.py" --restricted-practice --check
python3 "$ios/tools/generate_project.py" --practice-ui-tests --check
(cd "$ios/tools" && PYTHONDONTWRITEBYTECODE=1 python3 -m unittest -v test_stamp_native_source.py test_native_app_icon.py test_native_icon_bundle.py test_integrated_package_contract.py)
core="$ios/core/physics"
vehicle="$ios/renderer/live/vehicle/tests"
if [ "$mode" = --linux-host ]; then
    bash "$core/math/tests/verify-strict-reference.sh"
else
    HIGHWAY_TILTED_PINNED_REFERENCE=1 HIGHWAY_TILTED_FULL_STRICT=1 bash "$core/tilted/tests/verify-tilted.sh"
fi
bash "$core/crest/tests/verify-crest.sh"
bash "$core/reverse/tests/verify-reverse.sh"
bash "$core/frame/tests/verify-frame.sh"
bash "$vehicle/verify-contact-support.sh"
bash "$vehicle/verify-wheel-rack.sh"
node --test "$vehicle/source-vehicle-ranges.test.mjs"
bash "$ios/platform/input/binding/tests/verify-zxc-touch-binding.sh"
bash "$ios/platform/stage/diagnostics/tests/verify-practice-diagnostics.sh"
bash "$ios/platform/stage/tests/verify-stage-mode-coordinator.sh"
if [ "$mode" = --apple-host ]; then
    # Actual Metal draw/readback incl. a rolled and steered committed frame.
    bash "$vehicle/verify-zxc-live-vehicle.sh"
    bash "$vehicle/verify-zxc-live-vehicle.sh" --ios-sdk
    bash "$ios/renderer/live/tests/verify-zxc-full-scene-projection.sh"
    bash "$ios/platform/input/binding/tests/verify-zxc-touch-binding.sh" --ios-sdk
    bash "$ios/platform/stage/diagnostics/tests/verify-practice-diagnostics.sh" --ios-sdk
    echo 'Apple host/SDK gate only; separate device build and actual UI touch/export tests remain mandatory.'
else
    echo 'Integrated Linux host gate only; Apple Metal, SDK, simulator UI and device are not qualified.'
fi
