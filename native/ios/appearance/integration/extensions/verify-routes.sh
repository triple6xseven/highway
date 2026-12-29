#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-garage-routes.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
if [ "$(uname -s)" = Darwin ]; then set --; else set -- -use-ld=lld; fi
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$@" "$here/NativeGarageRouteCoordinator.swift" "$here/tests/RouteCoordinatorChecks.swift" -o "$tmp/check"
"$tmp/check"
if [ "$(uname -s)" = Darwin ]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios16.0 -sdk "$sdk" -typecheck \
    "$here/NativeGarageRouteCoordinator.swift" "$here/NativeGarageRouteMenuView.swift"
  echo NATIVE_GARAGE_ROUTE_UIKIT_IPHONEOS_PASS
fi
