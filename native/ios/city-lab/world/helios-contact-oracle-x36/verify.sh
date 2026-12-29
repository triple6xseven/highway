#!/bin/sh
# Usage: verify.sh /path/to/generated/CityTileArchive.swift /path/to/terrain-helios-13.json
set -eu
[ "$#" = 2 ] || { echo "usage: $0 generated-CityTileArchive.swift terrain-helios-13.json" >&2; exit 2; }
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/export-oracle.mjs" "$tmp/oracle.json"
node -e 'const fs=require("node:fs"), c=require("node:crypto");if(c.createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex")!=="67a2f84555a3fade0b661cae6075bfee686a0773c8237d6499452f1fb5bf7e79")throw Error("wrong original contact oracle bytes")' "$tmp/oracle.json"
swiftc -module-cache-path "$tmp/module-cache" -O -swift-version 5 -parse-as-library "$1" "$here/../contact/CityContact.swift" "$here/CheckContact.swift" -o "$tmp/check"
"$tmp/check" "$2" "$tmp/oracle.json"
# The differential must notice a changed roof support identity, not merely count samples.
node -e 'const fs=require("node:fs"), o=JSON.parse(fs.readFileSync(process.argv[1])); o.positions.find(p=>p.serial!==null).serial=null; fs.writeFileSync(process.argv[2],JSON.stringify(o))' "$tmp/oracle.json" "$tmp/counterexample.json"
if "$tmp/check" "$2" "$tmp/counterexample.json" >"$tmp/refusal" 2>&1; then echo 'wrong roof identity was accepted' >&2; exit 1; fi
grep -q 'X36_CONTACT_FAIL: source floor' "$tmp/refusal"
echo 'X36_HELIOS_CONTACT_NEGATIVE_PASS mismatched source roof serial refused'
