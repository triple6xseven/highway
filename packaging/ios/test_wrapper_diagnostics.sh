#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT
"${SWIFTC:-swiftc}" -module-cache-path "$build/cache" -O WrapperDiagnosticStore.swift test_wrapper_diagnostics.swift -o "$build/store-tests"
"$build/store-tests" "$build/current.json"
node --test test_wrapper_diagnostics.mjs
python3 verify_wrapper_diagnostics.py "$build/current.json" "$(printf 'a%.0s' {1..40})" "$(printf 'b%.0s' {1..40})"
