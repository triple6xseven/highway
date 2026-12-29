# Native Solo launch menu — original content / Stage-owned availability

Ashley lane. The only new production files are under `native/ios/solo/launch/`.
This is an embeddable UIKit controller and a pure, typed launch-request boundary
for the **existing** Native Lab. It is not a new app, new root window, renderer,
save system, driving kernel, or fourth edition. No Stage files were edited.

## Ported source inventory

`generate-launch.mjs` directly imports the original JS exports (`mountainRoutes`,
`mountainSampler`, `mountainCard`, actual sky palette, `worldName`/`nextWorld`,
`events`, `lessons`, test-rides). The menu labels are from the nine existing
HTML launch buttons. Objective names/tips and Hangar vehicle types/instructions
are extracted from the original authoring modules. Generation is deterministic;
verification compares the entire generated Swift file to these exact originals,
then the compiled Swift runtime compares all fields against a new JSON oracle.
No handwritten replacement scenery or invented route IDs.

- Free Roam: Highway, Chertogi Goroda, Downhill; original world's Sunset Isles,
  Neon Deep and Moonfall ordering. Events retains Race, Last Light (Bots On/Off),
  Free Drift, Mountain trials, Hangar, Drift Academy.
- 17 original passes × two directions. Preserve index, stable `canyon`/`ridgeN`
  ID, current layout, previous layout, City pose and replay identities, shared
  classification, original length and actual elevation, exact route-card SVG
  polyline and subtitle. All six authored Eclipse Cathedral branch polylines,
  named Gothic/Neon/Astral; horizontal mirror for Uphill per original CSS.
- 34 quick-practice choices and 102 Mountain Trials choices (Free practice,
  Time attack, Drift challenge), not aliases. All eight real Academy lessons,
  three authentic Hangar IDs/vehicles, nine world/road combinations, one City,
  and both Last Light bot variants: **159** immutable semantic destinations.
- UIKit: landscape-first responsive 2–5-column route cards, fixed direction
  and objective selectors above scroll, separate event pages, authentic title
  copy, route diagrams, readable status, 44 pt minimum button targets, exact
  accessibility IDs. ZXC mobile remains the recommended initial driver 31,
  never an assertion that another car has actually been installed. Every
  unavailable destination remains browseable but has a disabled launch button
  and a clear “Not yet available in Native Lab” label. Offline Solo only; no
  fake Continue, LAN/Online, records, tuning install, or new saved preferences.
  This is semantic/content fidelity and a native layout, not a claim of full
  web-menu pixel parity or a rendered 3D title showroom.

## Exact Agent X seam (reviewed X44 c2400efa5cdf94075fe21b2c36635b503bda8bf2)

- `native/ios/city-lab/app/native-mode-integration-x34/UnifiedNativeModeApplication.swift`
  is materialized in X44's graph as `UnifiedNativeModeApplication.swift`.
  `UnifiedNativeModeHost` owns the single window, `NativeModeSwitchOwner`,
  focused check, real build identity and actual exclusive `slot`. Only `.city`
  and `.downhill` families currently exist; `prepared(.installed)` means a
  controller exists, not gameplay ready. It waits for real drain evidence.
- `CanyonPassRoute.swift:78–83` only accepts index 0 / layout 1 / direction +1.
  `GroundedCanyonRide.swift:86–110` requires `practice`, `clear`, offline, and
  the restricted ZXC Sport configuration for backing/flight. `StageController`
  currently owns its own `NativeStageModeCoordinator` qualified for restricted
  ZXC Sport Practice, but initially defaults to `recordedPreview`.
- `CityModeStageController.swift:90–104` installs the canonical four-tile
  City preview adapter, not the original full-city modes. Preparation alone is
  not playable evidence; `CityPracticeStageAdapter.preparedDrawableOwner`
  and `activeRun` are lower-owner observations. X44 diagnostic Helios path is
  distinct from default live mode. Mountain/City transitions remain Agent X.
- Therefore NO automatic capability mapping exists in Ashley. Do not equate
  menu inventory, a build SHA, asset presence, or a method called `choose` to
  gameplay availability. At most the actual owner may admit the `.city`
  **boundedCityPreview** and exact `.downhill(index:0,layout:1,direction:+1)`
  **restrictedCanyonPractice**, with real installed/qualified ZXC, Sport,
  clear, supported config. X44's `choose(.downhill)` alone opens a family whose
  initial mode is recorded; before marking this choice available, Agent X must
  explicitly map to its actual restricted Practice preparation path, retaining
  separate owner-controlled Resume. Do not silently substitute Recorded.
  Even these two choices start **unavailable** without injected evidence.

Owner integration steps (not performed in this checkout):

1. Existing outer Stage host owns `ownerID = UUID()` and monotonic menu revision;
   pass its actual build `sourceRevision`, `NativeSoloDriver` and config UUID,
   plus an exact dictionary of qualified launch choices (no broad family
   fallback). A new driver/tune/weather/scene/focus generation has a new config
   token and/or revision. Recommend ZXC 31 in the existing profile, not another
   store. Only return `NativeSoloLaunchSnapshot` while foreground, exact menu
   attached, no in-flight old mode or preparation, and actual lower owner
   available. Missing or unsupported modes have no offer.
2. Inject `NativeSoloLaunchGate(owner:currentSnapshot:admit:)` and mount
   `NativeSoloMenuController` into the existing menu host. `admit` must recheck
   the exact actual menu lease, driver config and choice; it returns only
   `acceptedForPreparation` or `refused`. A refusal or accepted request is
   one-shot for that revision (re-publish a new exact revision for retry).
   The existing stage owner creates the real child, verifies readiness, handles
   old slot drain and its normal controller Resume separately. UI action does
   not spawn anything by itself. Existing garage can be injected by the owner
   as `requestGarage` with the exact current snapshot checked again by owner.
3. Invoke `refreshOwner()` on real owner changes/return to menu. Invoke
   `invalidateOwnerPresentation()` on scope/focus loss **even when hidden**;
   `retireOwner()` for destroyed host. Retained UI events additionally capture
   each render's UUID; they cannot apply to a new route/direction/page selection.
   Do not refresh with a reused revision after background/withdrawal, a changed
   config A→B→A, or after a request has consumed it. Do not supply a new source
   SHA inside the same host; a changed build needs a new owner.
4. Extend `offers` as actual complete Solo stages and route layouts qualify.
   `qualifiedSolo` is intentionally generic future owner evidence, never
   constructed from the catalog. Evaluate each direction/objective separately.
   No old route layout migration or hidden default route. A future selection of
   trial vs quick practice must remain distinct and preserve original rule IDs.

Exact integration files (explicit source graph, no auto-discovery):

- `NativeSoloLaunchSource.generated.swift`
- `NativeSoloLaunchCatalog.swift`
- `NativeSoloLaunchGate.swift`
- `NativeSoloMenuController.swift`

The bridge requires Foundation + UIKit only; it has no dependency on a second
application or shared Metal/controller source. It can coexist in the X44
single target. It does not claim that X44 activates it without owner changes.

## Validation

From repository root (existing npm dependencies):

```sh
bash native/ios/solo/launch/verify.sh --host
# Genuine Apple SDK runner, independent of host checks:
bash native/ios/solo/launch/verify.sh --apple-sdk
```

The first command ran on actual Swift 6.1.2 in Swift 5 compatibility mode. It
verified generated source/compiled Swift parity for original fields, 159 unique
choices, all current/previous route layouts, wrong index/direction, no alias
fallback, all unsupported combinations, foreign/changed/replayed owner, changed
build, driver ABA, temporary and invisible background, consumed/refused launch,
reentrant admission, stale evidence, and retirement. **368 accepted checks,
382 explicit refusals, 2 synthetic owner-admission observations, 0 stale
admissions, 0 installed-stage claims.** Apple script builds an actual iPhoneOS
arm64 UIKit object (no fake SDK); on Linux only lexical UIKit parse has run.
Physical iPhone layout/touch acceptance, actual integrated Stage launch,
city/physics parity, Metal frame presentation and IPA packaging are NOT claimed.

The optional `requestSettings` callback opens the separate `NativeSoloSettingsPanel` in the same actual parent. The parent must acquire a real distinct child scope and return true only on successful mount; the menu invalidates the previous presentation after either Garage or Settings opens, preventing old launch buttons from acting. Child mutation/confirmation uses the real child scope, not the invalidated menu ticket. On close the owner republishes a fresh menu revision and calls `refreshOwner()`. No second window or stage is created.
