# Combined native practice candidate (not activated)

Exact integration base (current diagnostics/foreground/crest/reverse
candidate): `437e06b23c592523bc47e170a9c931d6b76e206a`.
Pure-roll/contact/strict reference source:
`45d50e7fc4afc0a303cc2bd18eef87b628d5a0ac`,
tree `01ba808f6be2e57ea27ef559d929ac60fd6f1b95`.
Steered equipped wheel source:
`798bc959370d7d54d99c825d2e7182ae6498ce46`,
tree `963ea374eab65b1483dbc941ccb31e2ee6562910`.
Separate native AppIcon source:
`0f0b43d860760a01b88bcac13e7fdf17f868fbd7`,
tree `bf8483f6da04b6f03edd220d337b01a5e408f906`, also from 437e06b.
Shared original Web game tree remains
`bdbde5d7dbbece7035d350a02891de8e59e17daf`.

The diagnostic branch and physics source share a7760d5; strict reference
and wheel source share 237f315. The local merge reproduced four conflicts
(two generated practice projects, one frame adapter, one touch binding).
Conflict resolution retains the complete foreground gap policy/diagnostic
callback semantics and adds rigid-roll pose plus explicit reference
admission, with route and ride using the same profile at initialization
and after reset. The wheel-only source delta has no overlap with the
strict-reference delta after their shared base. The two practice
projects were regenerated from the combined generator (51 Swift/Metal
sources, now 11 resources including the native icon). The original
recorded project receives only the separate icon resource (15 sources,
8 resources). The icon integration reproduced four expected conflicts:
both practice projects, the generator and device build script. These
were resolved by preserving the icon catalog/source admission and actual
compiled icon bundle/IPA checks **and** the V8 license byte assertions.
All three projects were deterministically regenerated. The authored SVG,
opaque 1024x1024 PNG, manifests and icon bundle checker/tests are
byte-identical to the icon source. No icon asset is pulled from the web
or wrapper. PNG SHA-256:
`f00af2252b294b67ceb52d55ec8726f7b30d4fae836a28f60a7f387d612acaa3`.

The current actual app and renderer construction, actual UI tests,
diagnostic model and tests, and source-stamp implementation/tests are
byte-identical to 437e06b. No actual app feature/compile flag, default
settings, active release job or current downloadable IPA was changed.
The candidate may be evaluated with explicit host constructors, but
routed application activation requires separate actual Apple qualification
and a later reviewed shared capability between binding and renderer.
The named reference is not automatically selected on any host.

## Actual Linux results

Optimized Swift 6.1.3, Node 24.24.0, x64, exact locked Three r187.

- Unchanged numeric tolerance: 73,218 direct JS math words; full strict
  original game trajectory 10,200 committed ticks/897,609 numeric leaf
  comparisons (max absolute 9.83277459454257e-10).
- Existing upright crest: 2,400 commands, 206,400 fields, 200 flight
  ticks, four landings, real later tilted refusal unchanged (2183/2184).
  Reverse: five scenarios, 179,620 fields, 6,414 reverse ticks, four
  start clips. These are existing platform-profile gates; they do not
  independently qualify reverse under the new reference.
- Static equipped support: 24,387 actual decoded vertices, 2,311
  directions/3,374 poses. Steered equipped support: 2,698 genuine source
  poses, 791,904 original wheel corner comparisons, dynamic residual
  1.6653345369377348e-16, Float tangent penetration <=5.715e-6 m.
  Tangent-plane support only; not curved-asphalt or device parity.
- New combined host test: actual binding and input reducer, explicit
  pinned reference and pure roll, exact 500 committed ticks against
  independent fresh direct owner, 119 source steering/support frames,
  51 actual rolled non-neutral rack support frames. At actual tick 350,
  airborne roll and steering plus two held contacts survive a real
  discarded .75s scheduler interval: no command or ticks, same lease,
  unchanged committed pose/state/inputs/rack and zero fractional debt.
  Existing local aggregate diagnostic model records exactly 400 ordinary
  commits and one scheduler gap; stale input category, stale invalid
  timestamp refusal, reset, owner removal and persistence tests retained.
  In the temporary reset-only mutant that changes the stored reference
  ride reset argument back to .platform, the same integrated test fails
  at new-run tick 90. No tolerance changed.
- Existing frame gate 24 exact cross-rate trajectories/six varied input
  traces; touch binding eight scenario groups; stage coordinator eight
  groups; local diagnostics cadence/lifecycle/privacy/bounded persistence
  and export; unchanged source stamp three tests; original authored Three
  ranges/hierarchy two tests. All passed.
- The authored native icon source/admission and compiled-bundle checker
  host unit suites pass alongside unchanged source stamp: seven tests.
  The actual build script's archive-check Python block additionally
  passes a synthetic zip with byte-identical license, icon catalog and
  source stamp, and rejects six isolated mutants (missing/altered
  license, missing/short catalog, wrong primary icon, wrong source
  stamp). This is a package contract test, not an iPhone build or
  evidence of an actual compiled icon on device.

## Run

Install the repository's existing locked npm dependencies in this checkout
(e.g. `npm ci --ignore-scripts`). Use a genuine Swift compiler.

```sh
bash native/ios/tools/verify_integrated_practice.sh --linux-host
```

Apple exact original-source math and *actual* Metal/SDK checks:

```sh
bash native/ios/tools/verify_integrated_practice.sh --apple-host
```

The Apple Metal test is extended to use both real combined candidate
capabilities for its steered sample; its genuine GPU draw must observe
simultaneous nonzero roll/rack/airborne at tick 350, followed by identical
render matrices across a discarded scheduler interval. Static and legacy
paths remain separately tested. The Linux agent could only parse that
Apple test's Swift source, not typecheck Metal/UIKit or run the GPU.

Apple checks must additionally include the actual authenticated simulator
touch + Logs/export UI test suite and arm64 unsigned device build (with
exact source stamp and actual asset/license bytes) using the existing
release workflow. A successful host gate alone is not an iPhone FPS,
thermal, installation, UI or release claim.
