#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
GRAPH="${1:?private selected graph path}"
ORACLE="${2:?actual original JS oracle}"
SWIFTC="${SWIFTC:-swiftc}"
cd "$HERE"
mkdir -p host-check
cp TyreReadoutChecks.swift.txt host-check/TyreReadoutChecks.swift
NAMES=(TuningSelection.swift TuningSetup.swift TuningStockData.generated.swift NativeGarageTuningStore.swift NativeGarageTuningEditSession.swift GarageTuningControlModel.swift GarageTuningCatalog.swift NativeGarageSetupHandoff.swift BodyKitSelection.swift NativeGarageKitStore.swift NativeVehicleFinish.swift NativeFinishFileStore.swift)
FILES=()
for NAME in "${NAMES[@]}"; do FILES+=("$GRAPH/$NAME"); done
"$SWIFTC" --version
for OPT in -Onone -O; do
 "$SWIFTC" -module-cache-path "$HERE/host-check/cache" -swift-version 5 -parse-as-library "$OPT" -D HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION "${FILES[@]}" host-check/TyreReadoutChecks.swift -o host-check/checks
 host-check/checks "$ORACLE"
done
