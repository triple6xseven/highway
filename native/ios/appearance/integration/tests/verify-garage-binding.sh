#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
a=$(CDPATH= cd -- "$here/../.." && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/highway-zxc-garage-binding.XXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
if [ "$(uname -s)" = Darwin ]; then set --; else set -- -use-ld=lld; fi
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$@" "$a/BodyKitSelection.swift" "$a/BodyLookBook.swift" \
    "$a/finish/NativeVehicleFinish.swift" "$a/ZxcAppearanceSelectionOwner.swift" "$a/garage/NativeGarageKitStore.swift" "$a/garage/NativeGarageEditSession.swift" \
    "$a/looks/NativeBodyLookShelfStore.swift" "$a/finish/session/NativeFinishFileStore.swift" "$a/finish/session/NativeFinishEditSession.swift" "$a/integration/ZxcGaragePresentationBinding.swift" "$here/ZxcGarageBindingChecks.swift" -o "$tmp/check"
"$tmp/check"
swiftc -O -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules" "$@" \
    "$a/integration/NativeGaragePreviewReceiptGate.swift" "$here/NativeGarageReceiptChecks.swift" -o "$tmp/receipt"
"$tmp/receipt"
