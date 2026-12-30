# Wide City moving population and original asset handoff (inactive)

Independent continuation of the four-tile stationary Wide qualification. This
uses the exact sealed original X41 camera stream and original X38 input tape,
not invented drive positions. The original source SHA/tree, Node 24.24/V8,
Three r187 and literal original City population generator are pinned. The
1,200 original City.step inputs per profile are replayed and the full physical
snapshot is matched on every tick; no oracle state is fed to physics. Only
capture projection and drawable dimensions change. The prior 896×414 stock
reference is independently reproduced: all 21,636 sealed population fields
and 45,553 ordered terrain instance rows. Then compare Off, Wide 70, Wide 100
at actual rounded Eco drawable **985×455** (1,202 matched frames each), not
UIKit points or a claimed physical phone resolution. The extra capture is
nominally 1,792,520 bytes for one BGRA8 texture, not measured GPU memory.

## Measured original source selection

| Compared with Off, same 985×455 drawable | Wide 70 | Wide 100 |
|---|---:|---:|
| Extra detailed facade occurrences | 3,217 | 3,887 |
| Extra skyline instances | 30,557 | 36,437 |
| Extra palm instances | 1,407 | 1,720 |
| Extra original street instance rows | 12,288 | 14,933 |
| Extra moving-traffic instance rows | 1,933 | 2,283 |
| Extra terrain instance rows | 13,435 | 16,351 |
| Extra relic instances | 163 | 181 |
| Max simultaneous terrain/street/traffic rows | 55/49/15 | 56/52/17 |
| Max skyline rows | 109 | 112 |
| Max facade indices | 69,186 | 73,956 |

No existing street, moving traffic, terrain, palm, skyline or relic source
row is lost or reordered on these actual traces. The old detailed facade
broad phase has false positives: 86/97 old-only tile occurrences, and
818/824 old-only original 192-index windows. Verified every excluded leaf
against the exact authenticated original padded AABB and expanded frustum
or unchanged radial limit. **Zero unproved old-only window removals.** All
36 distinct detailed tiles are in the original 100-pack; zero omitted
material index words. This does not imply full City coverage or GPU pixels.

The expanded X41 route has no parked cars visible. Separately execute actual
original first Orbital frame with original camera block, all four profiles;
all exact six initial parked IDs/matrices, cached sphere seeds and original
opaque color order `[0,2,1,3]` match. The existing native parked selector and
its strict seed guard also match (four hidden-ID refusals). No relaxed seed.

## Native and actual package boundary

The actual existing Swift projection, lens, rail source selector, original
Relic draw plan and building-glow selector are checked independently against
the actual original population. At 3,606 actual-drawable views, 57,696 clip
words (max residual 2.274e-13), 8,792 original rail matrices, 2,405 original
relic IDs/matrices and 330,558 ordered building-glow point IDs match exactly.
Building glow retains only 24 source window updates across three runs and
same original 544-before/658-after player-optics ordering in each run.
No collection or save writes; no physical clock, GPU or UIKit claim.

`PopulationHandoff.v1.json` is the reproducible exact resource proposal.
Both original glow leaves and the original Rail/Relic asset pack total
141,905 bytes. Keep all existing 82 leaves byte-identical; these three
unique leaves would make 85 (no duplicate geometry, no proof fixtures in
IPA). They are not yet in engineering 39; actual expanded City rendering,
material and physical ownership, traffic/street admission, Glow order,
rail/relic rendering, Metal capture/resolve, device and complete city
coverage are distinct blockers. Do not silently substitute skyline for
missing detail, claim all City scenes qualified, or activate incomplete Wide.

Reproduce using the dedicated host CI or `capture.py` for each of the four
profiles (each fresh output), the original X38 tape generator, `parked-seed.mjs`
and `verify.py OWNER EXACT_BUILD39_GRAPH CAPTURE_DIRECTORY FRESH_REPORT`.
The report SHA is `50e6cac479ff2c6c4558a8c58adba82c10f1a32f879c2fae3988e46d0eeb7123`.
The source-only audit cannot authorize product rendering, IPA delivery or
physical performance. No changes to main, existing app, Stage, physics,
vehicle save, direct iOS port or public builds.
