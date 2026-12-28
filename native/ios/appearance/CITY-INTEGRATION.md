# Native cosmetic integration boundary (candidate handoff)

Read-only source review of canonical City branch
`ce4ab1f191db4f6ff97dcfd3b0ae1360cf0f1667` on 2026-12-28. This is a
handoff for the designated City integrator, not authorization to change
shared owners or a claim that the City app has equipped cosmetic assets.

| Source | SHA-256 at the reviewed commit |
|---|---|
| `city-lab/frame/vehicle-draw/NativeCityVehicleDraw.swift` | `34413c27e25136a14149974c655c69870d55643adb05112bc25f330f13fb51ae` |
| `city-lab/stage/CityPracticeStage.swift` | `c05687871177e96d8d63561aa4742f64126f7e291331d64d5f0646dd067d511c` |
| `renderer/assets/contract/NativeAssetCatalog.swift` | `a78deb30aad1b5556286c5c6cbab959e9fef4a91c76c2d0b99f533df09289b84` |
| `renderer/materials/ZxcMaterialResource.swift` | `ff7c4e89bf699f3f4f878b7ee304154752cce6e6bcb170a8fdc949783796796d` |
| `renderer/materials/ZxcMaterialShaders.metal` | `067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659` |

The actual City renderer is **NativeCityVehicleDraw**, not the similarly
named Canyon ZxcLiveVehicleMetal. City has five independent opaque
ranges (body + four wheels) and one optical range. It deliberately
requires the stock resource identity and exact draw/range/byte receipts.
Do not install a second car owner, alter the verified stock asset or weaken
the existing stock checks to accept arbitrary cosmetic submissions.

## Suggested explicit new appearance capability

1. Preserve the existing default stock branch, resource, source hashes and
   receipts byte for byte. Admit only stable ZXC asset IDs from the verified
   packed catalog, with namespaced layout `0x5a584301` after the catalog
   integrator explicitly reserves it. Use the existing authenticated
   decoder and one resident accessory cache. Do not copy entire stock
   meshes for an appearance change.
2. Prepare `ZxcAccessoryKitStore.Prepared` outside the frame scope, on the
   same renderer/device. If any part fails, do not adopt the proposed look.
   An appearance generation/identity (local to this City owner) belongs in
   an explicit cosmetic receipt. Capture it before drawable acquisition and
   verify it again after opaque scenery callback and before commit. Neither
   an obsolete prepared kit nor a receipt from a different catalog can
   authorize a frame. Cancelled or stale commands must be discarded,
   exactly as for current view/material/pose admission.
3. Build the optional wingless index buffer once from the already sealed
   **stock** material mesh. Stock body remains `0..<45948`. Wing None and
   each nonstock wing replacement use the distinct filtered 45,600-index
   buffer, offset 0; this is not a slice of the old contiguous stock buffer.
   Record the mask identity and actual index buffer in the new receipt.
   Four stock wheel ranges and optical group indices remain untouched.
4. Current City pose `CityVehiclePoseFrame` has the committed chassis,
   sprung matrix, actual rack and distinct frontSpin/rearSpin. For zero
   cosmetic stance use the actual four existing wheel model entries as-is.
   For nonzero stance, form the four local widened wheel transforms with
   the actual rack and **both still-authoritative axle phases**, compose
   each with the immutable **Double** City chassis model, then convert to
   the existing Float32 uniform once. Do not use the Canyon zero-spin
   overload or infer phases from frames/renderer time. Spring/body/optics
   stay the same as the accepted pose; collision footprint stays stock.
5. Under the one actual scene encoder and already admitted view, encode
   stock body (or mask), the selected wheel models, then additive authored
   parts using the exact same sprung body material uniforms, then existing
   stock optical groups over all opaque depth. The actual shared scene,
   terrain and Palm receipt checks remain in force. No second clear,
   encoder, target, tick, camera, sample or presentation.
6. Extend the agreed cosmetic-only receipt with equipped code, catalog
   revision, appearance generation, ordered stable part IDs and actual
   ranges, cache bytes and actual draws. Verify those exact expected
   values in both `NativeCityVehicleDraw.encodeChase` and stage preflight/
   completion. For this catalog, base resident bytes 1,415,328; optional
   masked indices 182,400; max resident accessory bytes 432,324 (all 22),
   max selected accessory payload 176,736. Logical buffer budget maximum
   2,030,052, excluding allocator alignment, pipeline/texture memory and
   unrelated scene allocations. Opaque draws 5 + selected additive count,
   optics 1, uniforms (6 + count) × 176 bytes. These are bounded contract
   expectations, NOT measured device FPS or GPU allocation totals.

## Required independent integration gates

- Stock City A/A and previous stock receipts; no implicit cosmetic default.
- All canonical source kit selections and old/new pack revisions use stable
  IDs. Exact body mask, stock wheel/optic unchanged, independent source
  nonzero steering/independent front/rear spin and rolled/chassis model.
- Mixed scene and car, valid whole kit, real same-encoder receipt, no
  duplicate/fallback draw; actual standalone car Metal A/A A/B stays exact.
  The unrelated strict City terrain repeat gate may not be relaxed.
- Reentrant kit change after scene callback, stale/foreign appearance
  generation, invalid prepared kit, missing/tampered last slot, new sample,
  cancellation, pause/Restart, device/owner replacement. No command
  commit/present on refusal; no physics stepping from cosmetic paths.
- Separate actual iPhoneOS SDK, native simulator/app controls, landscape
  physical iPhone XS Max long-play/thermal proof. Do not advertise new
  features in IPA or visible release until the integration is qualified.

## Selection epoch and resource retirement

The separate candidate `ZxcAppearanceSelectionOwner` demonstrates this
selection authority without inventing a second physics/view/command owner.
It binds a monotonic request number to its own identity, descriptor and
specific store instance; A→B→A is three distinct requests. A late old A,
foreign prepared store, cancelled request or failed asset read cannot
replace the last-good appearance. The selected snapshot strongly retains
the exact catalog store and prepared buffers. On a new successful
selection, previous unsubmitted snapshots refuse encoding. Already
submitted snapshots must remain retained in the real stage terminal
record, not discarded at the next view epoch. The owner itself never
commits, waits on, or retires a GPU command.

The actual GPU fixture additionally exercises stale A/B/A, failed
preparation, a different catalog with same stable descriptor, reentrant
selection refusal, and one real submitted old-snapshot command with
explicit terminal wait in the test. It measures cold and warm preparation
separately from encode. These host timings and logical bytes are not
iPhone performance: two fully warmed test catalog revisions account for
864,648 accessory bytes combined. The current prepare method is
synchronous on MainActor and may perform I/O/buffer allocation; call it
outside a drive frame, and qualify preload/swap latency on real phone.
