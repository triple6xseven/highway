# X19 west seam / presentation cache separation (qualification only)

**Not a game mode or rendering expansion.** This test-only lane changes no
physical owner, City stage/runtime, renderer, Xcode project, release or IPA.
Historical fixed-stage `d1b5d893681cf73f8539649aab584f01f16df84d` (tree
`8fcd9ac7c5fd43a770e14d2383aa4b60313a3eb0`) still admits only the original
four tiles, and its pose visual lane refuses the original street contacts.
Original Chase `82b9c800ab085b9e467bcfa32a04463192c5dd03` (tree
`2073d6edf646c405ac109ac19a10e7daed3b5794`) still pins only those four
camera tile receipts. The test extracts these exact owner source files into
a disposable directory; they are not duplicated into the repository.

Physical baseline: public X19 `29473d20ed2750c58484ecb5a8b3bf25ab514bd0`
(tree `511e5bff1c21c187bc18dc759f933127d02b411e`), native physical archive
129,503 bytes, SHA-256
`f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8`.
Original source pin `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This is the named
Node 24.24/V8 Linux x86_64 cohort, not an Apple numerical qualification.

## Genuine original source witnesses

The existing unmodified X19 exporter and raw `City.step` oracle regenerate
actual archive/trace and independent source comparison. Three real west
and return crossings (not source teleport or injected physics):

| Actual route | Outbound new neighbor | Return old neighbor |
| --- | --- | --- |
| north | tick 309, 170→169 | tick 1031, 169→170 |
| south | tick 314, 188→187 | tick 1254, 187→188 |
| four-way | tick 309, 188→187 | tick 1032, 169→170 |

The four-way path additionally crosses 187→169 and 170→188. Actual
new-neighbor physical prop hits are lamp6031 at tick19 in tile169, and
lamp6097 + phone9974 at tick22 in tile187; the source approach also hits
old-tile table3522 and board3523. Their source IDs, kinds, centers, ordered
physical collision histories and exact patch owners are witness data,
not generated visuals or substitute art. The X19 actual excluded traffic
counterexample tick285 (`trafficFlow.destroyed=1` despite empty `traffic`
array) remains unported and excludes arbitrary playable City use.

`generate-west-seam-view.mjs` then runs the actual original reduced stock
Chase bearing/base and mount source fragments, original `walls.boomLength`,
original source elevation and Three projection at exact selected source
seam/contact ticks and nearby samples. The test deliberately reselects Chase
at zero presentation dt for each view, both landscape 896×414 and portrait
414×896. These are explicit independent original camera cuts, not an
assertion of uninterrupted camera/boom state through missing visual tiles.
Every actual ray checks the original static table lacks out-of-scope special
shelter/rock/canopy flags. The result has 208 source views, 130 with all ray
and floor queries inside the existing four camera tiles and 78 requiring
missing camera data. The source camera is *only* reference evidence; the
native solver never consumes any of its observed positions or state.

## Native test-only integration and boundaries

The native test executes the **same unchanged** `CityVehicleSession`,
`CityTileCache`, `CityVehiclePoseBinding`, `CityChaseWorld` and
`CityChaseCamera` owners. Four separate session instances are a differential
fixture only, never new runtime physics owners. Each consumes only the same
raw controls at 120 Hz, and admission depends only on its own actual
committed body state. The first three get the same physical capacity-four
window. Their independent data-only presentation caches are warm (current
physical tile set), cold (fresh real decode at sampled boundaries, retired
immediately) and missing the new west tile (legacy four only). Compare the
**entire actual immutable native snapshot**, wheel patch, wall and ordered
street receipts across lanes at every committed tick, and actual source
positions/IDs without any source restore. Verify fresh/evicted visual lease
and exact height/query equality. One bounded cold stale snapshot may be
retained only for the test's negative lease witness; it is not active
residency or an application memory/FPS estimate. There is no mesh, scene
renderer, traffic or dynamic visual event owner here.

The fourth actual physical session deliberately withholds west physical
admission and then evicts east overlap while reversing in west. Each real
missing physical query must atomically refuse a tick twice (full pose,
clock, actual patch and actual street ledger unchanged), before admitting
the correct neighbor and retrying the identical raw tick exactly once.
Check the physical destination tile is already admitted at an actual
crossing. No source observed position decides when to admit or restore.

For approved legacy-only source camera cuts, use the actual Chase owner and
actual native pose binding, compare original eye, aim, FOV, boom, clearance
ray IDs and clip matrices. Where the source ray/floor requires a west tile,
require actual `CityChaseError.unavailableTile`; a cold expanded data-only
window must fail the current real `CityChaseWorld` source pin. Mathematical
legacy camera readback with active physical street history is not render
admission. The test also compiles actual unchanged old `CityPracticeStage`:
legitimate legacy assets must work; replacing only archive bytes with X19
or requesting the extended start must actually refuse, and genuine old
source street-contact refusal must deny a vehicle pose sample. It cannot
claim visible west props, wall/prop response draws or a new stage mode.

## Actual canonical host result

The full `verify-west-seam.sh` completed successfully (exit 0): the
unmodified X19 gate compared 494,214 physical values over 4,840 original
source ticks (485,061 exact) and 6,091 genuine floor/curb probes. The
separate five-trace differential exercised 4,839 ticks, nine seams and
six actual west/east crossings, three outbound and three inbound missing
physical transaction refusals (each same raw tick refused twice before
valid physical admission). There were 104 real warm and 104 cold source
queries, 99 stale visual receipts rejected, 2,907 committed physical ticks
outside the old visual window, including all three genuine new-west
physical prop hits. The current camera pin refused all 81 sampled
expanded data-only visual windows. Actual legacy scoped Chase owner
admitted 130 exact source cuts, refused 78 missing camera samples, with
3,640 camera comparisons, max absolute error 4.55e-13. Forty accepted
camera-math samples had active physical street history; none was granted
scene or GPU authority. The old stage's actual archive/source-start and
street-refused-car gates passed as negative controls. These are native
host-only mathematical/cache/session proofs, not actual iPhone or
expanded City render qualification.

## Reproduction

Fetch the three specified public commits (the gate intentionally requires
these exact immutable owners and source history). Install the repository's
existing Node dependencies. Use a Linux x86_64 host with Node v24.24.0 and
Swift 6.1.3, language mode 5:

```sh
bash native/ios/city-lab/stage/seam-qualification/verify-west-seam.sh
```

Optional `HIGHWAY_NODE_MODULES` and `SWIFTC` select existing authorized
installed dependencies. `TMPDIR` may select a large disposable local build
folder when a shared tmpfs is full. The full X19 comparison runs before
this separate fixture; actual source trace and owner trees are used, not a
mocked source controller. No GPU is required or simulated. A future real
integration must qualify current source camera membership for tiles169/187,
actual terrain/art/prop identities and contact->visual event parity,
transactional independent cache generations, dynamic traffic handling,
shared camera/frame/physical admission, actual Metal/iPhone lifecycle and
release gates before enabling any new playable City mode.
