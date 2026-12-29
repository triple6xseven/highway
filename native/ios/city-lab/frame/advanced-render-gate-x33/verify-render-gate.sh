#!/usr/bin/env bash
# Independent X33 qualification. A host pass does not imply Apple SDK/gpu.
set -euo pipefail
q=$(cd "$(dirname "$0")" && pwd)
frame=$(dirname "$q")
transaction=${X33_TRANSACTION_SOURCE:-"$frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift"}
sorter=${X33_SORTER_SOURCE:-"$frame/advanced-player-look-x33/CityX33TransparentOrder.swift"}
swiftc=${SWIFTC:-swiftc}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
[[ -f "$transaction" ]] || { echo "actual X33 transaction source unavailable" >&2; exit 66; }
case "${1:-}" in
  --host)
    [[ $# -eq 3 ]] || { echo 'usage: --host LOCKED_THREE_ROOT SEALED_SOURCE_FIXTURE_DIRECTORY' >&2; exit 64; }
    node "$q/verify-original-state.mjs" "$2"
    common=(-swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
    "$swiftc" "${common[@]}" "$transaction" "$q/SharedPassHostChecks.swift" -o "$tmp/transaction"
    "$tmp/transaction"
    "$swiftc" "${common[@]}" "$transaction" "$q/RenderProbeContract.swift" "$q/ReferenceRasterChecks.swift" -o "$tmp/reference"
    "$tmp/reference"
    python3 "$q/verify-source-fixture.py" "$3" "$tmp/joint.json"
    [[ -f "$sorter" ]] || { echo 'actual X33 sorter source unavailable' >&2; exit 66; }
    "$swiftc" "${common[@]}" -D HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY "$transaction" "$sorter" "$q/TransparentSourceChecks.swift" -o "$tmp/source-sort"
    "$tmp/source-sort" "$tmp/joint.json"

    # These are actual compiled copies of the transaction, changed in one
    # specific place each. Require a semantic red, not compiler failure.
    python3 - "$transaction" "$tmp" <<'PY'
from pathlib import Path
import sys
source = Path(sys.argv[1]).read_text()
out = Path(sys.argv[2])
mutations = {
    'opaque-order': ('s=try draw(streetOpaque),m=try draw(movingTraffic)', 'm=try draw(movingTraffic),s=try draw(streetOpaque)'),
    'alpha-order': ('case .opticsThenGlow: o=try draw(playerOptics,exact:1);g=try draw(streetGlow)', 'case .opticsThenGlow: g=try draw(streetGlow);o=try draw(playerOptics,exact:1)'),
    'fixed-count': ('guard n>=0,exact.map({n==$0}) ?? true', 'guard n>=0'),
    'late-current': ('try check();return n', 'return n'),
    'close': ('defer{close(encoder)}', 'defer{}'),
}
for name, (old, new) in mutations.items():
    if source.count(old) != 1:
        raise ValueError(f'negative control no longer exact: {name}')
    (out / f'{name}.swift').write_text(source.replace(old, new))
PY
    for mutant in opaque-order alpha-order fixed-count late-current close; do
      "$swiftc" "${common[@]}" "$tmp/$mutant.swift" "$q/SharedPassHostChecks.swift" -o "$tmp/mutant"
      if "$tmp/mutant" > "$tmp/mutant.log" 2>&1; then
        echo "X33_MUTANT_SURVIVED $mutant" >&2; exit 1
      fi
      case "$mutant" in
        opaque-order|alpha-order|close) needle='exact original opaque and transparent order';;
        fixed-count) needle='invalid count accepted';;
        late-current) needle='stale accepted at';;
      esac
      grep -F "$needle" "$tmp/mutant.log" >/dev/null || { cat "$tmp/mutant.log" >&2; exit 1; }
      echo "X33_COMPILED_MUTANT_REJECTED $mutant"
    done
    ;;
  --iphoneos|--macos-metal)
    [[ $# -eq 1 ]] || { echo "usage: $1" >&2; exit 64; }
    [[ "$(uname -s)" == Darwin ]] || { echo 'Actual Apple SDK/device required; Linux is not a GPU substitute.' >&2; exit 69; }
    sources=("$transaction" "$q/RenderProbeContract.swift" "$q/MetalProbeChecks.swift" "$frame/x30-composition-qualification/MetalTarget.swift")
    if [[ "$1" == --iphoneos ]]; then
      sdk=$(xcrun --sdk iphoneos --show-sdk-path)
      xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios18.0 -sdk "$sdk" "${sources[@]}"
      xcrun --sdk iphoneos metal -fno-fast-math -c "$q/RenderProbe.metal" -o "$tmp/probe.air"
      xcrun --sdk iphoneos metallib "$tmp/probe.air" -o "$tmp/probe.metallib"
      echo 'X33_IPHONEOS_SDK_PASS actual Swift typecheck and MSL compile only; no phone execution/presentation/FPS'
    else
      xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library "${sources[@]}" -o "$tmp/probe"
      xcrun --sdk macosx metal -fno-fast-math -c "$q/RenderProbe.metal" -o "$tmp/probe.air"
      xcrun --sdk macosx metallib "$tmp/probe.air" -o "$tmp/probe.metallib"
      "$tmp/probe" "$tmp/probe.metallib"
    fi
    ;;
  *)
    echo 'Usage: verify-render-gate.sh --host LOCKED_THREE_ROOT SEALED_SOURCE_FIXTURE_DIRECTORY | --iphoneos | --macos-metal' >&2
    exit 64
    ;;
esac
