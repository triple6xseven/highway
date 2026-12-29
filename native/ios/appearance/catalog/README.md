# Native garage collection

A browsable, landscape-first collection for the existing Native Lab. The 33
append-only integer vehicle IDs are the original `profiles` indices, not new
IDs generated from display names. ID 32 is **RAMANCHIK** in persistence and
**TAXI RAMANCHIK** on a showroom card. The web garage offers every vehicle:
no arbitrary class-based unlocks/currency requirements are invented here.

The original card shows the distinction between the Sport/Street measured bench
(launch, terminal speed and stopping distance), the stock physical specs and the
Classic Free Roam figures. Original registry rows and stock finishes come from
the existing `NativeTuning` and `NativeVehicleFinish` registries. Only original
UI labels, vehicle family, Classic readouts and bench rows not already ported
are generated here. No simulation or mesh creation is done while browsing.

## Minimal owner contract

Use the *existing* Native Lab garage, passing the private application-support
profile directory. Keep a single active child editor across Garage tabs; the
controller rejects duplicate catalogue children. For example:

    let store = NativeGarageVehiclePreferenceStore(directory: appSupport)
    let board = try NativeGarageCatalogController.open(
        in: existingGarage, store: store, isCurrent: isSameEditableGarageSession, didFinish: { outcome in
            // .saved(record) means only an app-local preferred vehicle.
            // Neither this event nor tapping a card attests to a rendered body.
        }, didRefuse: { error in /* surface error, keep the old selection */ })

The actual owner predicate is mandatory on opening, selection and Save. Owner Back calls `board.cancelAndClose()`. Rows preview named **cards** only.
Save explicitly remembers the selected vehicle for a future qualified owner.
Global backgrounding closes the draft without writes. The Native Lab default
is ZXC (31) **only for an absent preference**. Browser storage, current racing
vehicle, tuning, paint, stage, GPU resources, camera and the direct port are
untouched. No route or vehicle installation is automatically enabled.

The file is versioned, fixed-size (20 bytes), atomic and scoped to one private
app process. Its revision protects against stale writers including ABA. A
malformed, unsupported, oversized, symlinked or unreadable record is not
silently treated as fresh. Same selection performs no write; failed save
keeps the editor open. CRC detects accidental damage only.

## Checks

Run `native/ios/appearance/catalog/tests/verify-catalog.sh` after installing the
repository's locked JS dependencies. It executes the original JS exports,
compares generated rows, then compiles Swift and checks every native row and
the real on-disk transaction lifecycle. On macOS with Xcode the same command
also compiles the complete controller against the arm64 iPhoneOS SDK. The
conditional XCUI acceptance in `tests/GarageCatalogUITests.swift` needs the
integrator to expose `garage.collection.open` in the *existing* app; it is not
a Linux, simulator-render or physical-phone result. To deliberately regenerate
the fixed original rows use `node native/ios/appearance/catalog/tests/original-catalog.mjs --write`.

Before binding to another native vehicle, the renderer and driving owner must
qualify that ID's original mesh, materials, transforms and physical setup.
Never feed an unsupported preferred ID into a ZXC-only driving session.
