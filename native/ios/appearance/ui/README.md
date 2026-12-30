# ZXC body fitting board for the unified Native Lab

The board is a UIKit child view controller. It shares the existing garage/City preview, reserving only the trailing safe-area panel (55% on typical landscape phones); it never creates a renderer, camera, Metal buffer, display link, timer, game target or package. Taps update existing controls. The rest of the screen stays available for the owner's orbit gesture. Body only: these are not mechanical handling presets, paint/vinyl designs or a full save transfer.

## Integrator entry point

Add the three Swift sources in **this directory** (not `tests/`), the actual `appearance/garage` sources and their existing `BodyKitSelection.swift` / `BodyLookBook.swift` dependencies to the **existing** app target. Do not copy whole Appearance directories with test mains, do not add another executable, and do not expose unsupported cars. In Build 39, enter City, wait for a displayed running frame, explicitly Pause and open `city.dev.garage` → Body. The standalone opener `garage.body.open` is obsolete. Keep the same stock/optics resources and culling/projection authorities as the drive view. An entry-point example (host provides the real objects):

```swift
let session = NativeGarageEditSession(store: garageStore) { descriptor in
    // Owner-provided adapter: prepare every selected part and publish one
    // complete immutable draw snapshot, or throw without replacing the old one.
    let snapshot = try prepareAndInstallForCurrentPreview(descriptor)
    // Return the lease for *that exact* appearance + scene generation,
    // not merely bodyKit == descriptor.equipped.
    return NativeGaragePresentationLease({ currentOwnerAccepts(snapshot) },
                                        confirmed: { didActuallyShow(snapshot) })
}
let board = try NativeGarageBodyBoardController.open(
    in: nativeLabController, vehicleID: 31, session: session,
    inspectYaw: { yaw in previewOrbit.inspectOnce(radians: yaw) },
    didFinish: { _ in showDrivingControlsAgain() },
    didRefuse: { error in recordGarageFailure(error) }
)
```

The example callbacks are integration seams, not Swift APIs supplied by this directory. The presenter's return type is `NativeGaragePresentationLease`; never return an always-true lease in production. Keep the vehicle paused while the board owns inputs. A changed visual selection nevertheless needs one real draw of the dirty preview and its matching receipt; do not advance physics or start an always-running garage loop to satisfy Apply. If the owner offers a Back button, call `try board.cancelAndClose()`. Only when the actual scene/renderer has been destroyed should the owner call `try board.abandonDestroyedScene()`; it does not mean a user Cancel, and does not restore or persist anything.

**Preview** runs once per changed choice and must be admitted by the real presenter before the UI marks it selected. **Apply** durably saves and closes only after the actual displayed-snapshot receipt and successful persistence. While a draft is waiting to be shown, Apply stays hittable and explains that a retry is safe; it does not persist or close early. The owner can call `board.presentationDidChange()` once on a matching receipt to update the status without polling. **Cancel** restores the latest committed kit and closes after success. Failure leaves the panel open. A held button's touch is scoped to the edit token it began with; a stale selection cannot overwrite a newer draft. Per-slot buttons address numeric IDs, not display indices. Front/rear put workshop ID 5 *before* signature ID 4, exactly like the source garage. Street/Touring/Rush preserve Wing, Signature sets all five slots, and Stock uses the reversible local spare.

**Camera:** no call on opening, redraw, failure, active-part tap, whole kits, Apply or Cancel. First changed part on a different row emits that row's original inspection yaw; repeat swaps on that row leave the player's orbit untouched. Invoking the optional callback does not change physics, phase or camera mode. Presenter's first-frame/draw evidence and showing a non-stock kit on the physical handset remain integration gates separate from a validated edit token.

## Qualification

- `sh native/ios/appearance/ui/verify-ui.sh --host` checks the generated 28 original ID/label pairs, including special wings and workshop insertion order, and runs the real Swift model against the original JS preset oracle. It tests no-op/changed/category focus behavior without UIKit.
- `sh native/ios/appearance/ui/verify-ui.sh --sdk` uses real iPhoneOS SDK + actual garage session/file store to compile one arm64 Mach-O object. No simulator, GPU execution, device or UI taps are implied by an SDK pass.
- Once the existing app actually wires the owner, add `tests/NativeCityGarageTestRoute.swift` and `tests/GarageBodyBoardUITests.swift` to **its existing UI-test target**. Run `GarageBodyBoardUITests/testRealBodyBoardCancelApplyAndRelaunch` only against a fresh disposable install. It opens the board, changes Front and Wing, confirms Street keeps Wing None, cancels and reopens, applies and relaunches in the other landscape orientation. No skip on a missing entry point. Its screenshot shows UIKit surface only, not a Metal pixel comparison. Treat this as a pending real-UI check until an xcresult exists; do not dispatch against a player's save. Verify original material/stance/wing rendering and orbit on a physical iPhone separately.

In the current X34 source real drawable observation is unavailable on Simulator.
An unsupported presentation observer must fail/leave Apply pending, never
synthesize a positive receipt. The real persistence XCUITest is therefore a
physical-display acceptance gate until a supported observer is independently
qualified. The separate SDK gate and receipt-order host test remain valid.

## Saved looks on the same board

The original six named body-kit slots are available when the existing host
supplies **both** `shelf: NativeBodyLookShelfStore` and
`readEquipped: () throws -> NativeBodyAppearanceDescriptor` to
`NativeGarageBodyBoardController.open`. Pass the actual durable body's
read adapter from the same existing Native Lab owner. The controller checks
that its vehicle ID and equipped code match the active Body session before
Save equipped. It never uses the currently previewed code to create a named
record. Old host-only callers with neither dependency keep the pre-shelf
panel; providing only one dependency is refused.

The bounded shelf opens within the same scroll panel. Six retained row
controls are attached only for extant rows; each tap resolves the exact
stable ID and full shelf record, not a mutable row position. Names use the
original normalization, duplicate and limit checks in the real shelf store.
Saving writes only the named body shelf; it does not persist the Body draft.
No paint, rim, finish, vinyl, mechanical tuning, identity or physics is saved.

The Body session owns the entire pre-look manual draft (including the
reversible Stock spare). Selecting another look does not change that base.
**End preview** or closing the shelf restores that exact draft. Manual
part/preset/Stock edits are calculated from the restored base by the
session, then close the shelf. No auto camera change on look selection, shelf
actions or manual exit from a look. The existing footer becomes **Apply
look** while one is previewed, enforcing both the exact displayed preview
receipt and a read-only full-row/shelf-revision revalidation before the
durable Body write. Cancel uses the existing Body cancellation route. A
failed or stale operation remains a refusal, never a successful visual or
storage change.

Delete first captures the selected row, record and live Body ticket, then
shows Keep look / Delete look. Changing row, canceling, saving or any shelf
mutation invalidates that confirmation and older touch-downs. Confirm
revalidates captured identity, restores the pre-look draft and only then
conditionally deletes the exact named row. If restoration fails there is no
delete. If the shelf write refuses after restoration, the prior draft
remains visible and the row remains durable. Equipped Body is not changed.

The actual iPhoneOS SDK check includes the real `NativeBodyLookShelfStore`.
`tests/GarageBodyLookShelfUITests.swift` is a pending physical shown-receipt
UI test for the existing unified Native Lab target and a disposable fresh
install. It saves equipped while a different Body draft is active, previews
and restores that draft, checks Cancel/Apply and relaunch, confirms Keep,
invalidates a pending Delete by changing rows, and deletes only the selected
saved row. Do not execute against a user's saves or fake Simulator
presentation. A screenshot is UI surface evidence only. Existing body
rows and original 96 preset/source matches remain covered by
`verify-ui.sh --host`.
