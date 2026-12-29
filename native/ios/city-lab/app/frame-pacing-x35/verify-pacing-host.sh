#!/usr/bin/env bash
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);app=$(dirname "$q");lab=$(dirname "$app")
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
swift=${SWIFTC:-swiftc}
python3 "$app/native-mode-product-x34/join-unified-source.py" "$tmp/join"
python3 "$q/make-frame-pacing-overlays.py" "$tmp/overlays" "$tmp/join/joined/mode/CityModeStageController.swift" "$tmp/join/joined/CityPracticeStageAdapter.swift"
python3 "$q/make-frame-pacing-overlays.py" "$tmp/repeat" "$tmp/join/joined/mode/CityModeStageController.swift" "$tmp/join/joined/CityPracticeStageAdapter.swift"
diff -r "$tmp/overlays" "$tmp/repeat"
printf '\n// foreign owner drift\n' >> "$tmp/join/joined/CityPracticeStageAdapter.swift"
if python3 "$q/make-frame-pacing-overlays.py" "$tmp/bad" "$tmp/join/joined/mode/CityModeStageController.swift" "$tmp/join/joined/CityPracticeStageAdapter.swift" >"$tmp/bad.log" 2>&1;then echo 'foreign adapter admitted' >&2;exit 1;fi
grep -F 'unified adapter drift' "$tmp/bad.log" >/dev/null
common=(-O -whole-module-optimization -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "$lab/dev-app/CityDevRuntimeEvidence.swift" "$tmp/overlays/CityX33PreviewDiagnostics.swift")
"$swift" "${common[@]}" "$q/CityX35FramePacing.swift" "$q/PacingChecks.swift" -o "$tmp/check";"$tmp/check"
# Prior real owner host controls are unchanged aside from correcting its
# exact visible identity prefix from hardcoded X33 to Native Lab.
sed -e 's/X33 v0.1.5 (12)/Native Lab v0.1.5 (12)/' -e 's/60,000 event ceiling/2,000,000 event ceiling/' "$app/advanced-preview-diagnostics-x33/tests/HostChecks.swift" >"$tmp/regression.swift"
"$swift" "${common[@]}" "$q/CityX35FramePacing.swift" "$tmp/regression.swift" -o "$tmp/regression";"$tmp/regression"
python3 - "$q/CityX35FramePacing.swift" "$tmp/mutant.swift" <<'PY'
from pathlib import Path
import sys
a=Path(sys.argv[1]).read_text();old='if idle>gap/2{summary.idleDominantSlowEntries+=1}'
assert a.count(old)==1
Path(sys.argv[2]).write_text(a.replace(old,'if gap>idle{summary.idleDominantSlowEntries+=1}'))
PY
"$swift" "${common[@]}" "$tmp/mutant.swift" "$q/PacingChecks.swift" -o "$tmp/mutant"
ulimit -c 0 || true
if "$tmp/mutant" >"$tmp/mutant.log" 2>&1;then echo 'bad cadence attribution admitted' >&2;exit 1;fi
grep -F 'busy callback != idle' "$tmp/mutant.log" >/dev/null || grep -F 'long idle correlation' "$tmp/mutant.log" >/dev/null
echo 'X35 compiled wrong-attribution mutant rejected; exact owner drift rejected'
