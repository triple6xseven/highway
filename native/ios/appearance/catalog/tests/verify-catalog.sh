#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
core="$here/../../../core/tuning"
appearance="$here/../.."
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT HUP INT TERM
node "$here/original-catalog.mjs" "$d/source.json"
set -- "$core/TuningStockData.generated.swift" "$core/TuningSetup.swift" "$core/TuningSelection.swift" "$appearance/finish/NativeVehicleFinish.swift" "$here/../GarageCatalogData.generated.swift" "$here/../NativeGarageCatalog.swift" "$here/../NativeGarageCatalogSelection.swift"
if [ "$(uname -s)" = Darwin ]; then
    swiftc -module-cache-path "$d/host-cache" -swift-version 5 -parse-as-library "$@" "$here/CatalogChecks.swift" -o "$d/probe"
    xcrun --sdk iphoneos swiftc -swift-version 5 -target arm64-apple-ios15.0 -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" -module-cache-path "$d/cache" -module-name GarageCollection -parse-as-library -whole-module-optimization -emit-object "$@" "$here/../NativeGarageCatalogController.swift" -o "$d/catalog.o"
    echo GARAGE_CATALOG_UIKIT_IPHONEOS_OBJECT_PASS
else
    swiftc -module-cache-path "$d/host-cache" -swift-version 5 -parse-as-library -use-ld=lld "$@" "$here/CatalogChecks.swift" -o "$d/probe"
fi
"$d/probe" "$d/source.json"
