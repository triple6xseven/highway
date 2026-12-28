# Canyon grounded rail contact (pre-integration)

Exact current stock-only standalone Canyon rail stage from
`src/physics/collision.js` and `src/drift.js` at
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. The supported route is index 0,
layout 1, version 4, downhill direction +1, non-divided/unbanked, half-width
6.4 m. `StockPassMode` must already have validated current ruleset and stock
standalone Sport/Pro/Noobies, without reverse mode, burnout, extra local
boost, overdrive or City. Other routes, modes, tuned/legacy shapes, flight,
tumble or prototype/unsupported body-contact states are rejected. This is
not a full collision world, physics solver, recovery/teleport system or
scored game. No product activation.

## Exact contact behaviour / integration order

`CanyonRailContact` selects original stock mass and yaw inertia by registry
ID (all 33). The contact footprint is deliberately the same original rounded
body across the fleet and kits: radius `.36`, width term `.90`, length term
`2.17`, `railReach = radius + width*abs(cos(yaw)) + length*abs(sin(yaw))`.
It is not a custom hull fit to the 3D model or an added collision margin.

1. If this component owns the pre-motion impact clock, call
   `advanceImpactClock(state:dt:)` once at the exact 120 Hz tick. It is the
   original two-line `Drift.step` cooldown and visual-impact fade. Do not
   also decay these in the outer solver.
2. The outer body/tyre/ground solver integrates motion and recomputes Canyon
   curvature at the **new** station. Supply `PassRailState` after that motion,
   previous lateral position `fromX` and actual new route curvature to
   `resolve(state:input:)`. `fromX` is preserved at the API boundary because
   the original guardrail receives it, but a single undivided Canyon rail
   intentionally uses the final lateral position. Do not invent a swept or
   median crossing test; the divided/sloped rail branch belongs to other
   routes and is excluded here. Station is not clamped to the finish.
3. The normal impulse uses the original arriving-corner centre of pressure,
   yaw-vs-route relative rate, mass/inertia, bounce and longitudinal friction
   cap. Velocity and yaw momentum change together; penetration is projected
   geometrically onto the rail with no fabricated offset or second bounce.
   Source depth `<0` is clear, exact tangency is contact. An inward-moving
   scrape still corrects depth/reset cooldown but has no invented impulse.
   `railGap`, heading/slip, body-frame velocity and roll/pitch rates follow
   the original. The actual yaw, station and tyre flex stay unchanged.
4. If the already-decayed cooldown is `<=0`, the original hit count,
   impact speed, impact peak and `Drift.resetChain()` fields are updated,
   including a stationary exact contact. Any contact sets cooldown to `.62`.
   Sustained contacts during cooldown do not award a second hit or reset
   the chain again. A contact-free call modifies only `railGap`. The result
   gives `touched` and `newHit`, not a score or verified impact trajectory.
   The judge/points/sector proof is separate and has not migrated here.

The existing modern `Drift.guardrail` checks course + handling and returns
`railContact` **before** its legacy fallback. The `settleImpact` helper is
provided only as a **separate explicit** modern primitive (heading from
`atan2(vx,max(1,v))`, zero slip/yaw rate/front and rear flex, yaw set to
heading). Do **not** call it after current Canyon rail resolution: that
would incorrectly erase the original post-contact yaw/flex. It does not
reset position, score, station, velocities or cooldown. The oracle verifies
both primitives independently.

`PassRailBody`/`PassRailDynamics` carry the exact contact fields in SI units;
`PassRailChain` contains only the original reset fields and not the scoring
judge. The caller must pass actual airborne/prototype/tumble/body-contact
flags; never clear these to satisfy the gate. The deliberately conservative
finite input/state envelope (e.g. lateral ±10,000 m, nonnegative station
≤10,000,000 m, body speeds ≤500 m/s, canonical angles, bounded yaw/roll/pitch
rates, JS-safe counters) rejects unsupported or corrupt state. No new clamp
is added to physical force or pose beyond the original equations; if the
result would exceed the admitted state envelope the **whole** operation is
refused without mutating body, axle or chain state. This is not a new game
speed limit. The supported collision response has no authority over
rewind, airborne rails or whole-body tumbling, and must not silently fall
back to a different handling family.

## Source evidence and native gate

```sh
node native/ios/core/physics/rail/tests/generate-rail-oracle.mjs --check /tmp/rail-vectors.json
sh native/ios/core/physics/rail/tests/verify-rail.sh
```

The generator archives the immutable exact `src` tree. It uses actual
original `Drift` instances, `startPass`, stock profiles, current Canyon
course, `Drift.guardrail`, independent direct `railContact`, `settleImpact`,
and the exact source span of the two pre-motion impact clock statements.
No duplicated rail force arithmetic in the oracle, no gameplay edits, user
records, network, npm or external packages. A shallow checkout can use
HEAD only if the whole committed `src` tree matches the pin. The lock
records original blobs, hull/course identity and generated profile hash.
The 8.7 MB JSON is generated locally, not committed or bundled.

- 99 stock vehicle/handling combinations × 62 cases = **6,138** cases.
- Original `Drift.guardrail` and direct `railContact` agree for every case.
  4,257 contacts / 1,881 clear, 3,168 newly counted hits / 1,089 cooldown
  contacts, 2,079 left / 2,178 right, 198 stationary resets, 198 inward
  glances (no momentum change), 198 old-other-side invariance pairs, seeded
  varied yaw/velocity/curvature and exact just-clear/tangent/crossed probes.
- The 18 explicit `settleImpact` cases include 0/low/high speed to check its
  specific denominator and flex release. 240 stateful exact impact clock
  ticks prove expiry/fade. No whole-game or contact scoring is asserted.
- Native checks compare actual state and counter/boolean decisions against
  original solver outputs (≤1e-8 absolute or 2e-12 relative numeric
  tolerance only); no-contact unchanged fields, untouched yaw/flex,
  resetChain, no phantom hit on cooldown and no invented inward impulse
  are exact checks. Unsupported body/mode/route, malformed/nonfinite
  values, output-domain and fixed-step refusal test atomic state retention.
  The native test checks the actual code, not just generated profile data.

Original JS generation on Linux was repeated byte-identically, including
fresh shallow checkout. Swift is not installed here; the macOS host gate
is supplied but must still run before claiming native parity. These
component vectors cannot establish full vehicle behaviour, iPhone FPS,
thermals, steering feel or an end-to-end interactive game.
