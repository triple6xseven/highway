#!/usr/bin/env bash
# Independent corpus compares exact upstream Math.exp and subtraction
# words; current libc is a built-in non-equivalent negative control.
set -eu
q=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d);trap 'rm -rf -- "$tmp"' EXIT
node "$q/capture-angular.mjs" "$tmp/source.tsv"
node "$q/exp-oracle.mjs" "$tmp/source.tsv" "$tmp/exp.txt"
for flag in -Onone -O;do
  swiftc "$flag" -module-cache-path "$tmp/modules" -parse-as-library "$q/Node24RelaxationExp.swift" "$q/ExpChecks.swift" -o "$tmp/probe"
  "$tmp/probe" "$tmp/exp.txt"
done
