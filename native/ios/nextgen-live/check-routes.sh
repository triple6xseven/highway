#!/usr/bin/env bash
# REPO is the desired Ashley checkout; BUILD51 is the previously authenticated
# assembled Build51 Swift source graph. No Xcode, GUI, phone or network required.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="${1:?Usage: check-routes.sh REPO BUILD51_GRAPH}"; graph="${2:?Build51 source graph}"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/tidal-route-check.XXXXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
bash "$here/compile.sh" "$repo" "$graph" "$tmp"
"$tmp/checks" all
# Counterexample: a physically completed route that never needed to brake
# for a bend must not be qualified as a braking-before-junction run.
if "$tmp/checks" quay 6 6 >"$tmp/no-junction-braking.log" 2>&1; then
    echo 'Unexpectedly qualified a constant slow-speed run' >&2
    exit 1
fi
grep -Eq '^QUALIFICATION FAILED: route=quay .*cornerBraking=0 .*sectionFailures=0 .*wheelOff=0 .*obstacleContacts=0' "$tmp/no-junction-braking.log"
grep -q '^TIDAL_CONTINUOUS_SPORT_ROUTES_FAIL qualification$' "$tmp/no-junction-braking.log"
echo 'TIDAL_ROUTE_NEGATIVE_CONTROL_PASS slowCruiseReachedEastGate=true brakingBeforeJunction=false'
