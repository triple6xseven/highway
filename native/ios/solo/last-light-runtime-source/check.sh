#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd)
if [ "$#" != 3 ]; then echo "usage: check.sh ASHLEY_REPO BUILD58_IPA FULL_SOURCE_DIR" >&2; exit 2; fi
repo=$1; donor=$2; full=$3
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(cd "$here"&&sha256sum -c SHA256SUMS)
python3 "$here/prepare.py" "$repo" "$donor" "$full" > "$tmp/scopes.json"
node "$here/audit.mjs" "$repo" "$full" "$tmp/scopes.json" > "$tmp/receipt.json"
cmp "$here/receipt.json" "$tmp/receipt.json"
if python3 "$here/prepare.py" "$repo" "$full/height.bin" "$full" >"$tmp/bad.txt" 2>"$tmp/bad.log";then echo 'wrong donor accepted' >&2;exit 1;fi
grep -q 'wrong published IPA' "$tmp/bad.log"
echo "LAST_LIGHT_SOURCE_RUNTIME_OWNERSHIP_PASS receiptByteExact=true wrongDonorRefused=true actualSwift=false actualGPU=false noActivation=true"
