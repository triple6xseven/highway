#!/usr/bin/env bash
# Exact selected48, no packaging/activation or other product change.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
b=native/ios
bash "$b/solo/city-product-57/prepare.sh"
python3 -B "$b/solo/canyon-background-drawable/overlay.py" "$RUNNER_TEMP/hardened41" "$RUNNER_TEMP/health-background"
python3 -B "$b/solo/tidal-device-refusal-telemetry/overlay.py" "$RUNNER_TEMP/selected48" "$RUNNER_TEMP/health-telemetry"
python3 -B "$b/solo/city-product-health-candidate/compose.py" "$RUNNER_TEMP/selected48" "$RUNNER_TEMP/health-background" "$RUNNER_TEMP/health-telemetry" "$RUNNER_TEMP/health-selected"
python3 -B "$b/solo/city-product-health-candidate/verify-link.py" --check-plan "$PWD" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/health-selected"
