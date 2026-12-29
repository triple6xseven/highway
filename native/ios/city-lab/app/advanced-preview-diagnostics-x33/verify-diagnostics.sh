#!/usr/bin/env bash
set -euo pipefail
q=$(cd "$(dirname "$0")" && pwd)
app=$(dirname "$q");lab=$(dirname "$app")
swift=${SWIFTC:-swiftc}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
source="$lab/dev-app/CityDevController.swift"
evidence="$lab/dev-app/CityDevRuntimeEvidence.swift"
digest(){ python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$1"; }
before=$(digest "$source")
python3 "$q/make-diagnostics-overlay.py" "$tmp/generated"
overlay="$tmp/generated/CityDevController.swift"
# The production original remains byte-identical.
[[ $(digest "$source") == "$before" ]]
! grep -F 'CityDevRuntimeEvidence()' "$overlay"
! grep -F 'JSONEncoder().encode(evidence)' "$overlay"
grep -F 'diagnostics.submitted(evidenceKey(identity))' "$overlay"
grep -F 'diagnostics.terminal(evidenceKey(terminal.identity)' "$overlay"
grep -F 'diagnostics.presented(evidenceKey(frame.identity)' "$overlay"
grep -F 'diagnostics.drained(receipt.terminal.map' "$overlay"
grep -F 'occupiedHUD: [hud]' "$overlay"
grep -F 'diagnostics.statusSummary' "$overlay"
grep -F 'for item in [label, play, reset, recordLog, copyLog]' "$overlay"
grep -F 'width: CGFloat = 396, height: CGFloat = 44' "$overlay"
grep -F 'lessThanOrEqualTo: view.safeAreaLayoutGuide.widthAnchor' "$overlay"
grep -F 'case .renderTiming(let identity,let ms)' "$overlay"
grep -F 'gpuMilliseconds:terminal.gpuMilliseconds' "$overlay"
! grep -F 'UILongPressGestureRecognizer' "$overlay"
grep -F 'UIPasteboard.general.setItems' "$q/CityX33PreviewDiagnosticUI.swift"
# Unknown tracked changes and existing disposable output are rejected.
cp "$source" "$tmp/drift.swift"; printf '\n// drift\n' >> "$tmp/drift.swift"
if python3 "$q/make-diagnostics-overlay.py" "$tmp/drift" --source "$tmp/drift.swift" >"$tmp/drift.log" 2>&1; then
  echo 'unapproved source drift accepted' >&2; exit 1
fi
grep -F 'unapproved tracked controller source drift' "$tmp/drift.log" >/dev/null
if python3 "$q/make-diagnostics-overlay.py" "$tmp/generated" >"$tmp/existing.log" 2>&1; then
  echo 'existing output overwritten' >&2; exit 1
fi
grep -F 'FileExistsError' "$tmp/existing.log" >/dev/null
common=(-swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
"$swift" "${common[@]}" "$evidence" "$q/CityX33PreviewDiagnostics.swift" "$q/tests/HostChecks.swift" -o "$tmp/host"
"$tmp/host"
# Execute the actual existing seven-control layout's ten landscape fixtures
# with the generated 396x44 status panel; not a new layout approximation.
input="$lab/../platform/input"
"$swift" "${common[@]}" "$input/LandscapeArrowInput.swift" "$input/LandscapeArrowData.generated.swift"     "$input/surface/ArrowTouchDispatch.swift" "$input/surface/ArrowSurfaceLayout.swift"     "$overlay" "$lab/dev-app/tests/CityDevHUDChecks.swift" -o "$tmp/hud"
"$tmp/hud"
# Parse active UIKit branches without claiming SDK compilation.
sed -e 's/^#if canImport(UIKit).*$/#if true/' "$overlay" > "$tmp/ActiveController.swift"
sed -e 's/^#if canImport(UIKit).*$/#if true/' "$q/CityX33PreviewDiagnosticUI.swift" > "$tmp/ActiveUI.swift"
"$swift" -frontend -parse "$tmp/ActiveController.swift" "$tmp/ActiveUI.swift" "$q/CityX33PreviewDiagnostics.swift"
echo 'X33_DIAGNOSTICS_OVERLAY_PASS exact source seal, drift/overwrite negative, visible measured HUD occupancy, active Swift lexical parse; no actual UIKit/SDK/device claim'
