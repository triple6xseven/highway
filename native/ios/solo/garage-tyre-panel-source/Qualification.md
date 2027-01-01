# Native Workshop: nominal dry per-axle tyre readout (source-only)

**Not active in Build60/current shipping product.** Not an install, physics change, real-car measurement, Metal test, or iPhone visual result. This isolated graph does not modify any existing route/renderer/Stage owner.

## Exact graph and ownership

- Build60 combined 345-source graph: `edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34`.
- Previous readout-only 345-source oracle-qualified graph: `0d4860c2a97666d8f7afa35fb16a678384ec488d00774156fe887ee80387cec0`.
- New private 346-source graph: `807a292ce53bbaf98d6802524ce3a9c0e1a7d5845d8d31e09cfa8a9f4ba67505`.
- Two existing owners only: `NativeGarageTuningEditSession.swift` (guarded same-file append) and `NativeGarageTuningBoardController.swift` (four guarded hooks plus same-file extension). One new helper `GarageTyrePanelReadout.swift`. Other 343 original source bytes untouched. In particular old `GarageTuningControlModel.swift` and its calculated power/mass summary, session transaction bodies, persistence, route, host, Stage, Metal and simulation remain unchanged.
- `compose-panel.py` reproduces both exact prior graphs by stripping the opt-in portions; a tampered base or witness refuses before publishing either graph or receipt. This is source-byte proof, not executable/binary agreement. All panel declarations and hooks require both `HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION` and `HIGHWAY_NATIVE_GARAGE_TYRE_PANEL_QUALIFICATION`. No shared build flags edited; no product activation.

The genuine current product controller's actual `configureGarageMenu()` still exposes only **Body**, **Finish**; no call to `NativeGarageZxcRoutes.openers` was found in the prior 345-source graph, and its sole `host.openTuning` call is the unused Workshop lifetime adapter. The already-compiled tuning board cannot be claimed reachable. The helper adds an opt-in typed `NativeDrivingHUDScale` handoff overload in the existing route/host interface; it delegates to the original host and uses the same mounted child, scope, cancellation and abandonment behavior. The real route owner must later explicitly pass its applied `NativeSoloAppliedPreferences` snapshot via `NativeDrivingHUDScale` and independently prove proper mount/revocation. Until that is done the original board openers stay unchanged and the optional panel defaults to its typed 100% factory scale. The candidate does not add a menu item or create another app.

## Panel scope

The original scroll container gains one accessible vertical group after the current calculated setup summary, before the existing page content. Two compact multi-line rows each show front and rear values and same-car stock deltas; no new gesture/control/buttons. Exact source nominal coefficient (μ), at each axle's own static local load, dry, before weather, load transfer or driving assists. Explicitly calculated, not measured. Current accepted draft and provisional held values have distinct headings, and stale/unavailable clears all four values.

ZXC31 original JS factory:
- Traction/braking F 1.17 μ (Stock), R 1.30 μ (Stock)
- Cornering F 1.17 μ (Stock), R 1.30 μ (Stock)

ZXC31 Drift preset + Drift tyre compound:
- Traction/braking F 1.21 μ (+0.04 μ), R 1.21 μ (−0.09 μ)
- Cornering F 1.28 μ (+0.11 μ), R 1.03 μ (−0.27 μ)

No new edit or generation authority. Held projection uses actual board contact epoch, physical slider identity/index/hierarchy and existing captured session token; the session verifies exact complete original catalog proposal equality for the held value, checks both accepted board and held token same vehicle/editor/generation/scope, and fails closed (all numerical values disappear). It does not write or move generation. Existing held release commits draft only, Reset/Undo unchanged, Save existing future-drive entry only; cancel and route closure clear numbers. This does not claim the tuned setup is actually installed in any physical drive.

The readout uses typed app percentage (80/85/90/95/100/105/110) and UIFontMetrics/Dynamic Type, no view transform, fixed new label height, text shrink, touch repositioning or render-size changes. Actual fitting is an Apple UI qualification to be measured, not inferred from source.

## Evidence actually executed

Swift 6.1.2 x86_64 Linux `-Onone` and `-O`, Swift 5 language mode, actual selected source imports. In each mode: 3,605 original source configurations / 14,420 fitted values / 132 stock / 74 rounding edges / 65,006 total independent numerical/readout assertions; 4,170 transaction assertions (all 33 original store owners); 2,460 additional real-session UI projection/transaction assertions (all 33 vehicles). No UIKit. Exact prior oracle `tyre-oracle.json` SHA-256 `41c33341f83b981f0bd845203d3fbc25f100086c4335edf3658b19a91f8f265f`, generated from pinned JS source revision `c2400efa5cdf94075fe21b2c36635b503bda8bf2` and available in previous freeze `267f3aecb6ce9b590d6d5ac844d00455dfa1f544fc3b730d071ae23f252ed241`. This freeze references, not duplicates, this large already-qualified fixture.

Projection negatives: wrong vehicle/editor/current generation, invalid held scalar/value/range/full preview, cancellation/reopen, raw parked, revoked owner, lost scope, stale save, actual durable bytes, stock/reset/undo and ABA. Six actual Swift lexical parse checks: base, both flags off, readout-only, panel-only (no readout), both on, forced hidden UIKit branch and test witness syntax. Forced lexical parse not a UIKit typecheck. Every source pin and exact graph reconstruction passed, plus altered-base and altered-append negatives. See logs.

## Apple gate (not run)

1. Reproduce private graph from exact original combined graph with `compose-panel.py <base> <new-graph> <new-receipt>`. Verify receipt. Run `check-source.py`, host using actual original Oracle and a macOS SDK Swift wrapper if on Apple (`xcrun --sdk macosx swiftc -sdk "$(xcrun --sdk macosx --show-sdk-path)" ...`; do not use bare Swift driver on macOS 26). No change to City route or product flags.
2. Run `python3 check-apple-sdk.py <base> <new-graph>` manually on Apple SDK host. Uses original exact eighteen flags from pinned base link plan, arm64 iPhoneOS 16+ and iPhone Simulator SDK with explicit xcrun SDK path. Typecheck exact original baseline, both off, readout-only, both-on and actual UIKit witness, plus arm64 simulator. This is SDK typecheck, not actual GPU/Apple UI. Any red typecheck blocks further use. No push/archive/installation requested by this recipe.
3. In a **test-only** Apple test runner, place real visible parent in horizontal safe-area window and invoke `TyrePanelUIKitChecks.run(parent: scale: category:)` from actual main actor using production UIKit board, original session, distinct temporary on-disk store each run. Programmatic UIKit control events verify label scope, four exact stock and drift coefficients/deltas, existing action/drag/cancel/release/reset/undo, revoked owner and late event, save/cancel/reopen, no writes until Save, real record revision/bytes, no new control size changes, explicit percent+Dynamic Type font sizes, actual wrapping and scroll fit, no retained numbers on revocation. Test witness is not part of graph or an app entry. It has only been lexically parsed here. If test runner encounters an actual layout or acceptance failure, report and fix source on private graph before considering any product route. A future route integration still needs separate real-owner test (not faked host frame receipt).
4. Actual Simulator visual and interaction captures: iPhone XS Max class safe-landscape logical width/height around 896×414 (or available 874×402 and an XS Max simulator), both landscape orientations and notch safe area; 80/100/110% first, then all seven percentages; system .large and accessibility large/extraExtraExtraLarge. Capture actual panel in stock, drift compound, held, release, scroll-to-late-page and revoked states with current rendering underneath in later route qualification. Check each label visible on vertical scroll, no clipping or horizontal scroll, enough footer/44pt controls, no new touch obstruction, no stale readout, full VoiceOver F/R/deltas, no premature physics install, original Save/Cancel and garage orbit/viewport owners preserved. Retain raw screenshot/geometry, not text or simulated layout alone. Programmatic test is not a physical touch receipt. Verify user-facing typed percentage actually injected from currently applied product preference by real route owner before calling any screenshot production.
5. Physical XS Max (landscape) user/device after separately qualifying the route owner if desired. Inspect thumb reach, font, scroll, simultaneous touch and pause/resume, safe-area both directions; no visual acceptance/performance/thermal claim until physical device. No GPU/renderer change here.

## Files

`Graph.json` exact private graph receipt; `BASE-LINK-PLAN.json` exact prior 18-flag plan; source witness texts, check scripts and logs. Existing shader/graphics/physics stream is untouched. No branch push, shared checkout or release flag changes.
