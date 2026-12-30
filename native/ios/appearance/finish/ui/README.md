# Original Paint / Rims / Custom paint in the unified Native Lab

The Finish panel is a UIKit child view controller inside the existing
Native Lab product. It uses the original seven paint names and four rim
names, IDs and sRGB colors from `NativeVehicleFinish` (which is separately
checked against the JS garage). This generation exposes only qualified
vehicle 31, ZXC; there is no fourth game, second renderer, camera owner,
new frame loop, per-frame UI work or new mesh/material allocation.

## Existing host entry point

Add the two Swift production files here (not `tests/`), the actual
`finish/session` sources and existing Body/Garage/Finish dependencies to the
same app target. Do not copy test mains into an app. The integrator opens
the real paused City → `city.dev.garage` → Finish (Build 39). The standalone
`garage.finish.open` entry is obsolete. Close
Body first; close Finish before returning to Body or selecting another car.
Both editors must share the same actual appearance owner, stock geometry,
optics, accessory resources and rendered receipt authority. This panel
cannot replace the host's route/ownership checks.

```swift
let session = NativeFinishEditSession(store: finishStore) { vehicleID, finish in
    // Existing owner composes the current body with this exact prepared
    // finish, installs atomically (or throws before effect), and retains
    // its actual presentation authority. Example callback names only.
    let snapshot = try prepareAndInstallForCurrentPreview(vehicleID, finish)
    return NativeGaragePresentationLease({ currentOwnerAccepts(snapshot) },
                                        confirmed: { didActuallyShow(snapshot) })
}
let board = try NativeFinishBoardController.open(
    in: nativeLabController, vehicleID: 31, session: session,
    didFinish: { _ in showDrivingControlsAgain() },
    didRefuse: { error in recordGarageFailure(error) }
)
```

Whole-paint/rim selection, actual Preview, and Reset route through the
typed transaction session. A dirty finish needs an actual matching display
receipt before Apply. Notify `board.presentationDidChange()` on that edge,
not on every frame; it updates only a label once. No fake/optimistic
receipt, no auto-save when a field changes, and no per-frame material
conversion. A user Back uses `try board.cancelAndClose()`. Only when the
render owner/scene is actually destroyed may the host call
`try board.abandonDestroyedScene()`; it does not mean Cancel or persist a
draft. User failure remains recoverable and leaves the panel open.

## Behavior

- Trailing safe-area panel, original order of color chips, separate paint
  and rim rows, selected borders and accessibility state. Controls are
  minimum 44 pt, including RGB sliders and Apply/Cancel. The owner keeps
  manual orbit untouched in **all** finish actions.
- Palette/rim taps request existing shared-material previews; changing
  paint does not clear another rim choice. Custom paint hex accepts ASCII
  six-digit `#RRGGBB` with optional # or lowercase. Three exact byte sliders
  and text share a local form/color swatch; explicit **Preview custom**
  (or keyboard Done) submits one actual preview rather than uploading on
  every keystroke or slider movement. A local staged/invalid field blocks
  Apply. Rim choices preserve unsubmitted custom text; an explicit palette
  choice or Reset discards it. Held Preview/Apply cannot submit a newer
  text proposal under an older contact.
- Apply stays available for a changed but not-yet-displayed admitted
  selection; pending presentation produces a recoverable wait/retry
  message, never a successful save. Cancel restores the latest durable
  finish. Factory Reset restores exact factory body paint and Silver rims
  for ZXC (`#C2CBD8`), not the nearest palette color. Stripe/vinyl are
  explicitly unavailable; no body kit, physics, user identity or full
  preference save is touched. Separate app-local Finish file-store schema
  belongs to the session, not this UI.

## Evidence

`sh native/ios/appearance/finish/ui/verify-finish-ui.sh --host` runs pure Swift
form tests: all 33 stock selections, valid/invalid custom codes, 768 channel
byte inputs and refusal/nonmutation on out-of-range values. These tests are
not visual or UIKit evidence.

`sh native/ios/appearance/finish/ui/verify-finish-ui.sh --sdk` compiles the
real UIKit, both actual editors, and their session/store/value sources into
an arm64 Mach-O object against Apple iPhoneOS SDK. SDK compile is not a
display or physical device result.

`tests/GarageFinishBoardUITests.swift` is a pending actual-app test:
include it and `appearance/ui/tests/NativeCityGarageTestRoute.swift` only in
the existing Native Lab's UI-test target after the real
open route, receipt adapter and finish persistence are available. Run with
a fresh disposable English-language install and actual shown-receipt device
support. A Simulator build whose real drawable observer is unavailable
cannot pass this exact shown-receipt test; do not lower or fake the gate.
Checks source palette/rims, invalid form refuses Apply, Cancel restoration,
custom + rim Apply, relaunch in opposite landscape, then durable factory
Reset. The attachment is UIKit surface evidence only, not a Metal pixel
comparison, orbit/thermal proof or physical device validation by itself.
