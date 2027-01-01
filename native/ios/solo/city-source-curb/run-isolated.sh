#!/usr/bin/env bash
# No generated fixtures are written to repository.
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp -R "$here/"* "$tmp/"
bash "$tmp/check.sh" "$@"
bash "$tmp/tamper-check.sh" "$2"
