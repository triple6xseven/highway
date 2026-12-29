# Original mechanical garage controls in the unified Native Lab

This is a UIKit child panel for the **existing** app product, not another
application, driving mode, renderer, physics owner or installed setup.
The current City and Downhill stock vehicle contracts remain unchanged.
The mechanical session calculates a value-only draft using the already
qualified original typed core. Its save is explicitly **Save setup for
future qualifying drive**. Only Agent X's future qualified drive owner may
install that selection and generate its separate actual receipt. This UI
does not call or emulate a physics installation or require a cosmetic
drawable receipt for a value-only file save.

## Integration seam

Add the three Swift production files here (never the tests) and the existing
`tuning/` owner and pinned `core/tuning/` inputs to the unified app target.
The existing garage host exclusively opens one Body, Finish or Tuning
editor at a time; it remains responsible for authorization, paused state,
current scene identity and routing. A host entry `garage.tuning.open`
should open the real current vehicle using the typed session:

```swift
let session = NativeGarageTuningEditSession(store: mechanicalFile)
let board = try NativeGarageTuningBoardController.open(
    in: nativeLabController, vehicleID: 31, session: session,
    didFinish: { outcome in
        // .saved(record) means saved for qualification, NOT installed.
        // .cancelled writes nothing. Existing host owns the next route.
        didCloseMechanicalEditor(outcome)
    },
    didRefuse: { error in recordGarageFailure(error) }
)
```

The example callbacks belong to the host. A real user Back invokes
`try board.cancelAndClose()`. Only actual scene teardown invokes
`try board.abandonDestroyedScene()`: it discards a local draft and removes
the board without a completion/resume callback into a destroyed scene.
It does not delete a previous saved setup.

## Original workshop behavior

- Landscape trailing safe-area panel, original names/help, accessible
  choice state and minimum 44 pt hit targets. Presets, Parts and
  Adjustments are direct pages. Parts have direct rows for compounds and
  the five hardware slots. Adjustments provide the original four systems
  (Tires, Powertrain, Brakes, Suspension & steering), all seven integer
  offsets and ten advanced integer dials in the source order/range.
- Street, Drift, Grip, Highway, Custom and ZXC Raw are garage presets,
  not Sport/Pro/Noobies. ZXC Raw is available only for ID31, and the typed
  session keeps parked hardware and dials while its controls are removed
  from the active UI. Selecting another preset restores the parked
  selection. Reversible Reset tune / Undo reset is one body-independent
  mechanical draft action; no named setup library or cosmetics are changed.
- Labels, source ranges, presets, compound/part choices and descriptions
  are generated from the existing web `garage-workshop.js`,
  `physics/profiles.js` and `physics/upgrade-parts.js`, not reinterpreted
  force parameters. Calculated engine output, torque, mass and compare
  with stock are derived from exact `TuningSetup`; steering lock, balance,
  brake bias, spring/damping, gear ratio, brake gain and response
  readouts use actual setup fields plus the selected offsets. They are
  **estimates from the model**, not dyno or measured tyre grip.
- Each physical slider gesture stages a local typed proposal and actual
  setup calculation at changed integer values, without modifying the
  session or writing. Release commits at most one typed session edit;
  a cancellation, focus loss or page change discards the held proposal.
  +/- controls and VoiceOver increments use the same typed operation.
  Captured touch/epoch ownership refuses late/stale actions. Only visible
  adjustment group views are attached (built on demand, retained until
  panel closes); no per-frame work, shader binds, GPU allocations or
  physics operations. Reset/Undo and Save stay in the existing panel.
- Cancel is no write. Save uses the exact current draft and the existing
  CAS file-store; a persistence failure keeps the draft alive. UI reports
  saved for future qualification only through the host's .saved outcome.
  No fake "applied" receipt. Named mechanical setup library and actual
  axle grip display remain separate unfinished scope.

## Qualification

`bash native/ios/appearance/tuning/ui/verify-tuning-ui.sh --host` regenerates
the source catalog and compiles/runs pure Swift control tests with the actual
session and pinned core (positive/negative ranges, readouts, RAW parking,
reversible reset, source IDs, staging and canceled no-writes). The owner
gate `../tests/verify-mechanical-tuning.sh` independently checks pinned
source hashes, app-local storage and future-drive handoff.

`bash native/ios/appearance/tuning/ui/verify-tuning-ui.sh --sdk` compiles the
real UIKit controller, value model, existing typed session/store and core to
an ARM64 Mach-O object against Apple iPhoneOS SDK. That is not UI activation,
draw/physics evidence or an IPA.

The optional `tests/GarageTuningWorkshopUITests.swift` is a pending actual-app
UI fixture. Add only to the existing unified Native Lab UI-test target after
the real host exposes `garage.tuning.open`. It uses a fresh disposable
garage, verifies selected hardware survives preset/RAW transitions,
Reset/Undo, an advanced gear value, Cancel and save/relaunch in opposite
landscape. It does NOT validate any tuned drive, installation or physical
GPU. Do not execute it against a player's saves.
