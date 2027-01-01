#!/usr/bin/env bash
# Run only from the isolated manual CI job, or a fresh local RUNNER_TEMP with four pinned artifact directories populated.
set -euo pipefail
: "${RUNNER_TEMP:?fresh runner temp}"
cd "$(git rev-parse --show-toplevel)"
b=native/ios/solo
# These have previously built the exact selected graph on Apple. They do
# archive validation and graph generation only; no native Swift or JS drive.
cat <<'PINS' | shasum -a 256 -c
c104a8147fc465f00acf63bee94bcef2844ada6ddab48471a8419ec1ded56cd7  native/ios/solo/city-product-58-health-pose/prepare.sh
1aae1bd07dbdf6a780e92c842bf7f7deb18dc7b0a71e9d6060db76f272723dcc  native/ios/solo/city-product-health-candidate/prepare.sh
1408880e4346d8e105710d00dea4d9b0a0ae207a09fd56795e7ec6f3f6dd77dd  native/ios/solo/city-product-57/prepare.sh
2fef47237121531d83472f9a2edaae84bde0a1a5ad21c96a80295779537df660  native/ios/solo/product-garage-entry/prepare.sh
38a5a9ccd3dcc3cdf73dd0960564802339b8e328b7f66865ce66ff91c46b12de  native/ios/solo/city-product-58-health-pose-r2/repair-diagnostics.py
PINS
[[ ! -e "$RUNNER_TEMP/owner" && ! -e "$RUNNER_TEMP/city152-private" ]]
bash "$b/city-product-58-health-pose/prepare.sh"
python3 -B "$b/city-product-58-health-pose-r2/repair-diagnostics.py" "$RUNNER_TEMP/selected58" "$RUNNER_TEMP/selected58-r2"
donor="$RUNNER_TEMP/donor58/Highway-Native-Lab-0.1.27-build58-health-pose-unsigned.ipa"
[[ -f "$donor" ]]
python3 -B "$b/city-boundary152-ci/reconstruct.py" "$PWD" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/selected58-r2" "$RUNNER_TEMP/wave48.json" "$donor" "$RUNNER_TEMP/full-source" "$RUNNER_TEMP/city152-private"
