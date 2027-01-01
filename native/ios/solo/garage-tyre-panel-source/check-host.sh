#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
GRAPH="${1:?private source graph absolute path}"
ORACLE="${2:?actual original source oracle absolute path}"
SWIFTC="${SWIFTC:-swiftc}"
cd "$HERE"
mkdir -p host-check
for TEST in TyreReadoutChecks TyrePanelChecks; do cp "$TEST.swift.txt" "host-check/$TEST.swift"; done
NAMES=(TuningSelection.swift TuningSetup.swift TuningStockData.generated.swift NativeGarageTuningStore.swift NativeGarageTuningEditSession.swift GarageTuningControlModel.swift GarageTuningCatalog.swift NativeGarageSetupHandoff.swift BodyKitSelection.swift NativeGarageKitStore.swift NativeVehicleFinish.swift NativeFinishFileStore.swift GarageTyrePanelReadout.swift)
FILES=()
for NAME in "${NAMES[@]}"; do FILES+=("$GRAPH/$NAME"); done
"$SWIFTC" --version
for OPT in -Onone -O; do
 for TEST in TyreReadoutChecks TyrePanelChecks; do
  "$SWIFTC" -module-cache-path "$HERE/host-check/cache" -swift-version 5 -parse-as-library "$OPT" -D HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION -D HIGHWAY_NATIVE_GARAGE_TYRE_PANEL_QUALIFICATION "${FILES[@]}" "host-check/$TEST.swift" -o host-check/checks
  host-check/checks "$ORACLE"
 done
done
