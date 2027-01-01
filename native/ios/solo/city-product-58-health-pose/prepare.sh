#!/usr/bin/env bash
# Exact selected48 health+pose graph, isolated from other candidate layers.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
b=native/ios
bash "$b/solo/city-product-health-candidate/prepare.sh"
p="$b/solo/city-pose-admission57"
python3 -B "$p/overlay.py" "$RUNNER_TEMP/selected48" "$RUNNER_TEMP/pose-overlay"
python3 -B "$p/compose-health.py" "$RUNNER_TEMP/health-selected" "$RUNNER_TEMP/pose-overlay" "$RUNNER_TEMP/selected58"
python3 -B "$b/solo/city-product-58-health-pose/verify-link.py" --check-plan "$PWD" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/selected58"
