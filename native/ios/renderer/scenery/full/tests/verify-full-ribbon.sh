#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
renderer="$here/../../.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp/ribbon-checks"; rmdir "$tmp"' EXIT
node "$here/../export-canyon-full.mjs" --check
node --test "$here/../canyon-full.test.mjs"
swiftc -O -swift-version 5 -parse-as-library \
 "$renderer/../core/SliceAsset.swift" "$renderer/NativeRendererMath.swift" "$renderer/MetalGeometry.swift" \
 "$renderer/scenery/CanyonSceneryData.swift" "$here/../CanyonFullRibbon.swift" "$here/FullRibbonChecks.swift" -o "$tmp/ribbon-checks"
"$tmp/ribbon-checks" "$renderer/../core/Fixtures/ZxcSlice.json"
