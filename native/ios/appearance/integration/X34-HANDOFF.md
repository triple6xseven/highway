# Ashley → Agent X: unified Native Lab appearance and garage

Reviewed exact inputs: previous Ashley `fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f`,
X34 `9f121590d9e512a2134ac77395d44f1adf21949d`, main
`5aa7a492ca0b4687387db74ccebcf7e29cbf913c`. During the review the live X34
branch advanced to `cd5568f985ec9b4b46176c880a6cd76bddaeb7d7` (only the
license hash in `build-unified-product.py`, no player-render source changes).
Recheck live refs and exact generated source hashes before adoption. The
current tracked X34 uses Ashley's old stock-only source pin. **No main, X34,
release workflow, app Bundle ID, direct web-wrapper or physics change is made
by these Ashley files.** Only one Native Lab app remains.

## Real City renderer opt-in

`../city/tests/qualify-x34.py` reads the exact X34 unified graph and generates
only disposable owner source proposals, including the actual advanced
player renderer and shared one-pass transaction. The semantic boundaries
are reviewed against X34's exact source and refuse changed anchors. This
is not an alternate renderer or a fourth app. The integrator owns applying
the verified diff and replacing its SHA/source-file manifest; compile the
existing single unified product rather than creating a new target.

X34's original `CityX33PreviewResources.locate` already packages all 22
accessories with the correct stock geometry and catalog. Do not copy them
twice. The six stock-only/draw/resource seams belong to Agent X. Preserve the
material owner's exact current look check, actual pose/view/stage claim,
existing advanced opaque shader and LessEqual depth, sorted optical draw,
and same command/drawable acquisition. No new render queue, stage or
physics session. Asset/selection work remains outside encode. Consult the
city adapter and its measured tests for the ordered opaque span count, not
a constant 5+N assumption. Never use the older standalone shader's depth
mapping in X34.

## Existing app controller hookup

Add production Swift files explicitly (no `tests` entry points):

- original `BodyKitSelection`, `BodyLookBook`, `ZxcBodyAssetBinding`,
  `ZxcAccessoryNativePack`, `ZxcAccessoryMetal`, `ZxcAccessoryKitStore`,
  `ZxcBodyPresentation`, `ZxcAppearanceSelectionOwner`;
- `city/ZxcCityOpaqueKit.swift`, `city/ZxcX34KitFrame.swift`;
- `garage/NativeGarageKitStore.swift`, `garage/NativeGarageEditSession.swift`;
- `ui/GarageBodyBoardModel.swift`, `ui/ZxcBodyBoardCatalog.swift`,
  `ui/NativeGarageBodyBoardController.swift`, `looks/NativeBodyLookShelfStore.swift`;
- `finish/NativeVehicleFinish.swift`, `finish/session/NativeFinishFileStore.swift`,
  `finish/session/NativeFinishEditSession.swift`, `finish/ui/FinishHexEditor.swift`,
  `finish/ui/NativeFinishBoardController.swift`;
- `integration/ZxcGaragePresentationBinding.swift`,
  `integration/NativeGaragePreviewReceiptGate.swift`,
  `integration/ZxcNativeGarageHost.swift`,
  `integration/ZxcX34GarageReceiptBridge.swift`.

The two dedicated local stores and UI cover body appearance and paint/rims (not mechanical or vinyl). The stable original
vehicle IDs and bit encoding remain separate from physics and asset LOD.
No claim of complete mechanical tuning/paint/vinyl migration. Each dedicated app-local record is 24 bytes per edited car; never copy an entire web profile
or diagnostics. Confirmed edits persist across relaunch. Malformed files or
missing selected resources refuse and preserve existing durable bytes.

Retain the *same* `ZxcAccessoryKitStore` produced by `locate` alongside its
existing `appearance` owner. The new sixth disposable proposal adds the same-store
field and opts into `.boundOpaqueOnly`, not another store. Once that actual renderer is installed and paused, use
`ZxcNativeGarageHost(directory:owner:store:scope:isInstalledAndEditable:projectedPixels:requestDirtyFrame:)`.
`directory` is Application Support; `scope` comes from actual Stage ID,
resource owner ID and frame epoch. The guard checks the current mode/scene,
foreground focus and exclusive paused garage ownership. On install, call
`restoreSavedAppearance()` before driving. A failure is visible and blocks
silently dropping an equipped part to Stock. Do not replace active owners
or change the frame's physics/camera data to make a save load.

Expose actual existing-controller buttons `garage.body.open` and `garage.finish.open`;
call `host.open(in:inspectYaw:didFinish:didRefuse:)` or
`host.openFinish(in:didFinish:didRefuse:)` respectively. The host excludes
overlapping draft editors; both use one appearance generation/actual receipt.  Keep game input disabled
while this board owns touches; use the existing render/camera view in the
remaining screen area. The existing camera owns the actual orbit; the UI
only suggests one source-authored category yaw on its first changed part.
Back must call `cancelAndClose()`; do not discard a failed rollback or
pretend a failed Apply succeeded. On actual scene destruction call
`abandonDestroyedScene()` after retiring the old interaction and respecting
actual submitted-resource retention. Recreate host on a changed owner/epoch.

**Important remaining integration seam:** X34's current drive `advance` is
run/scoped and advances physics. `requestDirtyFrame` must be implemented by
the existing Stage owner as a bounded one-shot paused preview, using its
existing immutable pose/material/camera transaction, no hidden Resume, no
fake dt/physics tick, no continuously running garage scheduler. The Ashley
host deliberately does not own that API, and does not synthesize visibility.
A selection admission alone changes the desired render kit, not a proof of
visible output. Apply is unavailable until an exact real display receipt.

At actual `submitAdvancedPreviewDrawable` success, mint
`ZxcX34GarageSubmittedPreview(frame:identity:ordinal:)` from that *exact*
immutable submitted frame and returned command identity. Use the existing
actual submission ordinal, not a counter advanced by attempted frames.
`submitted(to:)` registers this one command; forward its exact terminal
`CityStageCommandCompletion` and exact positive `CityStageDrawablePresentation`
via the bridge. It rejects stage/owner/epoch, tick/view/material/appearance
generation mismatches; the gate rejects a reused/stale ordinal, wrong
command, incomplete/dropped frame, and callbacks arriving after retirement.
The host mints no fake `presentedTime`. Actual display observation is unavailable
on current Simulator builds. Treat UIKit/SDK and offscreen Apple GPU tests
as distinct from real presentation and physical gameplay. On actual receipt
`presentationDidChange()` updates the board once, no polling.

## Qualification / roll back

Run the Ashley branch workflow. Host Linux evidence checks actual Swift
file operations, retention and failure rules, original 28 ID/labels,
96 kit presets, camera behavior, and asset format against source. The City
proof uses the actual X34 advanced shader and the exact unified source graph
with disposable owner overlays for iPhoneOS SDK; separate real Apple Metal
offscreen checks are not claimed until their actual run succeeds. Use the
workflow run and exact commit receipts, not an earlier fc5f2e3 GPU pass.

For adoption, retain the previous stock-only pin and no garage menu option
as the reversible fallback; do not alter/delete existing saves on rollback.
Before package publication require actual unified Apple SDK and player draw
evidence; actual same-stage stale refusal, retained in-flight snapshot until
matching terminal and one pending command; exact stock + fitted appearance
and optics on actual Metal. On a physical iPhone test the paused garage,
first visible fitted frame, Apply/Cancel/Stock, relaunch, both landscape
orientations, manual orbit retention and stable physics. The UI test
requires the actual app entry and real visible receipt, not a synthetic pass.

The third-stage color seam retains the exact prepared geometry identity on a paint/rim-only change, carries admitted finish colors in Snapshot and passes those existing 176-byte material uniforms to both advanced opaque and optical owners. Original stock color uses the unchanged stock uniform path. Finish Apply requires the same positive real display receipt; Cancel restores only its record. Body and Finish never alter one another or physics. Real installed UI, paused one-shot dirty rendering and actual display receipt remain Agent X integration gates.

Named looks are now inside the existing Body panel. The same host injects a bounded separate shelf record and authoritative durable equipped read. Save equipped never saves a transient draft; End restores full previous body/spare; selected row is revalidated by exact shelf revision before Apply. No new menu/view renderer, no body/finish cross-save, no physical change. The new offline `pipeline/kaido-base` module proves authentic Kaido body+shared wheel mesh, original opaque cabin material tag and wing-cut/stancing contract. Its load/Metal-buffer qualification is not the ZXC period shader or activation of a playable Kaido; Agent X must add its distinct material/physics owner after separate qualification.

## Current X35 owner lineage and saved mechanical setups

Latest reviewed native product source is Agent X
`f804364bf7203335ce7aac8208f618305fd74535` (X35 pacing preview). Its exact
`verify-pacing-sdk.py` SHA-256 `491b0ea769911de66e1b4938163cf655650148a77d5faf3d8170bacd7bdd0fad`
wraps the same hash-sealed X34 graph, replacing diagnostics, City controller
and adapter and adding its pacing owner. Ashley qualification applies that
exact literal source insertion first, then the six existing appearance
proposals and new source owners. No Agent X source is edited. Run
`verify-city.sh --graph-x35 <clean exact X35 checkout>` or `--sdk-x35` on
actual Apple SDK. Do not copy the X34 controller over the X35 pacing owner;
route the real paused dirty frame/menu/receipt into X35's actual controller.

The mechanical editor is intentionally **saved setup for future qualified
drive**, not live Apply. The existing native solver/setup calculator stays
pinned, original three core tuning files are explicit graph inputs. The
separate typed store and UIKit controller compute original values and save
only on explicit Save, never touch the body/finish generation, physics or
existing stage. The injected host excludes overlapping Body/Finish/Tuning
editors and exposes a fresh saved setup handoff, not an installed receipt.
For actual modified driving Agent X must qualify one coherent immutable
setup (same source/ruleset/vehicle/revision) through all physics kernels and
contact resources, then admit it at a new drained session owner. Ordinary
Restart should use the existing installed immutable setup, not silently
pick a new saved value. Existing stock-only guards stay in place until
separate source-oracle and real device qualification.
