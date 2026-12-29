# X34 advanced native frame CPU qualification (host, not activation)

Exact measured public base `60f19a3af4cd176c6677045c095b4a65c8c8aff2`,
tree `d5e43e2e15f04040c75f572bcc11b24bac5d029f`. No source owned by
Stage, admission, renderer, physical simulation, app or existing CI is
modified. Generator creates only disposable copies. No native bundle,
GPU command, drawable, phone FPS or production publication receipt.

The harness loads the real authenticated legacy, advanced and composed
resources; pinned original raw recover replay SHA
`02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`
and original source pose/camera/selection witness SHA
`af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`.
It replays actual Stage input ticks and Recover, checks exact physical
time/tick/warp/position, original source GL matrices and exact terrain
selection words. The actual nonescaping admission `current()` is measured
16 times **inside** its existing synchronous scoped read, never passed
through an escaping wrapper; the actual binder check is separately timed
four times, and the actual terrain/traffic/street CPU plans are prepared.
One-shot, superseding old same-clock or later candidates and reentrant
physical mutation are denied. Timing is optimized Swift 6.4 Linux WMO,
monotonic ns to µs, no Metal encoding or iPhone evidence. Outer scope time
excludes controlled body and extra timed current calls. Individual
components are not a prediction of phone frame rate; whole-process RSS
is not per-frame allocations.

18 original traces contain 3,080 supported camera views. The current
actual X33 clear-material restriction refuses the entire west-reverse
trace (`unsupportedRegion`); original visual/physical resource availability
does not authorize this material. Both actual optimized variants agree
on rejection. The other 17 complete traces provide 2,569 accepted views,
8,061 exact original committed ticks, 12 actual Recover, 7,690 stale/live/
reentrant checks; terrain 74,198, traffic rows 32,920, street batches
20,801, glow keys 102,760. Stable measured digest
`7214984a9515ef6b6785e313f30b3ee52f34e4a0d1a4e2526172e55dc763d1f5`.

## Immutable admission experiment

The candidate only replaces repeated **immutable** numeric parity checks
in the already properly minted, private, immutable candidate scope. Full
original exact terrain/clip/uniform/physical-owner/identity parity remains
at prepare (unchanged); all real binder, actual effective look and material
owner, source/camera/pose/currentness postconditions, cut, one-shot,
foreign/reentrant rejection remain. It does not derive actual currentness
from an immutable hash or skip actual owner validation.

Three alternating run rounds, median of each run's p50/p95:

| Actual host operation | Original µs p50 / p95 | Immutable variant µs p50 / p95 |
|---|---:|---:|
| source join | 121.443 / 234.514 | 122.625 / 227.083 |
| outer qualification | 97.487 / 183.908 | 88.133 / 165.360 |
| one extra current | 19.616 / 31.373 | 17.116 / 28.175 |
| one binder current | 3.673 / 5.954 | 3.623 / 6.032 |
| terrain draw plan | 0.761 / 1.472 | 0.771 / 1.432 |
| traffic draw plan | 9.144 / 14.843 | 9.084 / 15.013 |
| street draw plan | 158.199 / 282.175 | 162.014 / 271.520 |

Whole process median peak RSS original 53,588 KiB vs candidate 53,476
KiB; negligible, not an allocation benchmark. The existing actual X32
typed gate independently passed 12 negatives with this disposable
variant (forged numeric/foreign physical or appearance owner, stale
same-clock, cuts, reentrancy, consumed receipt), plus compiler proof of
non-forgeable candidate and nonescaping current. The save of about 2.5
µs per guard on this host alone does not justify a claim of meaningful
iPhone FPS or relaxation of currentness. Original source stays unchanged.

## Street-plan candidate

The sealed catalogue already uniquely enumerates all 140 source sites in
ascending canonical ID order. Compute sorted tile groups at one authenticated
load, and build one duplicate-checked state map per actual frame.
Traverse canonical catalogue sites, not per-frame sorted state copies, and
reuse every previously validated `state.row` in original district traversal.
No removal of any source-row/palette/event/geometry/frustum/capacity/
glow/metadata validation or logical owner check. This removes temporary
dictionary/set construction and sorts, retains a bounded static index.
The old and candidate plan are compiled side-by-side in the same disposable
binary. Each actual immutable frame uses identical inputs, alternating
which plan runs first. Verify exact generated model identity, key/row order,
uniform words and every Float32 bit (including signed zero) of original
matrix/palette/event/glow output, including reversed legal state inputs
and malformed duplicate/foreign/short array negatives. The unchanged
original source 140-view `StreetDrawPlanChecks` runs directly against the
candidate and actual original contact histories at the start; no fallback.

## Reproduction

Use an isolated checkout with exact public base object and exact Ashley
owner/pinned original source objects available. Set `SWIFTC` if needed.

```sh
D=native/ios/city-lab/frame/advanced-frame-cpu-profile-x34
# All arguments are exact verified local source/resource archives.
python3 "$D/verify-profile.py" RAW SOURCE LEGACY ADVANCED COMPOSED OBSTACLES /tmp/x34-base --traces 18 --build-only
python3 "$D/verify-profile.py" RAW SOURCE LEGACY ADVANCED COMPOSED OBSTACLES /tmp/x34-immutable --traces 18 --variant immutable --build-only
python3 "$D/compare-profile.py" /tmp/x34-base/baseline /tmp/x34-immutable/immutable /tmp/x34-base/fixture.json LEGACY ADVANCED COMPOSED OBSTACLES /tmp/x34-ab
python3 "$D/verify-immutable-negative.py" /tmp/x34-immutable/CityAdvancedViewAdmission.proposed.swift SOURCE LEGACY ADVANCED COMPOSED OBSTACLES
# Generate the original source renderer rows with the real locked Three.
HIGHWAY_NODE_MODULES=/path/to/locked/node_modules node native/ios/city-lab/frame/street-draw-x30/tests/source-plan-oracle.mjs /tmp/x34-street-source.json
HIGHWAY_NODE_MODULES=/path/to/locked/node_modules node native/ios/city-lab/world/vehicle-street-visual-qualification/tests/generate-street-visual-oracle.mjs /tmp/x34-street-contacts.json
python3 "$D/verify-profile.py" RAW SOURCE LEGACY ADVANCED COMPOSED OBSTACLES /tmp/x34-street-pair --traces 18 --variant street-pair --street-plan /tmp/x34-street-source.json --street-contacts /tmp/x34-street-contacts.json --build-only
# Cohort is the independently verified complete admitted source trace set.
/tmp/x34-street-pair/street-pair /tmp/x34-ab/admitted.json LEGACY ADVANCED COMPOSED OBSTACLES /tmp/x34-street-source.json /tmp/x34-street-contacts.json
```

All derived fixtures and owner code overlays are local and disposable.
The current comparison explicitly classifies unsupported source scopes
instead of reporting a false full City qualification.

### Paired street result (three runs)

All three repeats passed the actual original Three 140-view fixture:
1,271 original batches / 3,938 selected authored rows / 94,512 exact
Float32 words; 2,285 outside-scope source rows omitted, 24 negative
controls, 14 actual contact histories accepted reduced/refused non-reduced,
2 actual extinguished points. Across all 2,569 accepted complete X33
source views, both plans produced identical **146,220 ordered authored
keys, 1,865,120 exact Float32 words**, 41 reversed input-order controls;
duplicate, foreign and short-state negatives denied by both. Stable
street digest `baa19118b9237b8bdb08da3c016620387323759b231c2fec4e051a8526d70e96`.

Median-of-three-run p50/p95:

| actual plan constructor | p50 µs | p95 µs |
|---|---:|---:|
| original | 148.875 | 222.205 |
| immutable catalogue cached + single state map | 86.100 | 136.035 |

**42.17%** median, **38.78%** p95 improvement for this host plan constructor;
absolute savings 62.775 and 86.170 µs, respectively. Alternating order
per actual frame, same process and source state; validation and digest
comparison are outside the timed constructor. This shows a substantial
street preparation win, not game FPS/GPU or iPhone memory. Static catalogue
index uses bounded extra resource storage; temporary collections removed
structurally, allocations per frame not directly measured. Unlike the
small admission experiment, this is a worthwhile narrowly scoped review
candidate. Existing source owner files remain unchanged in this commit.

Generate optional production-review-only minimal diff (no host key forging
helper, original plan type name restored):

```sh
python3 "$D/make-street-pair.py" /tmp/x34-proposal-sources --proposal /tmp/x34-street-cache-proposed.diff
git apply --check /tmp/x34-street-cache-proposed.diff
```

Exact proposal SHA-256 `3d47e7fa4c4efc45cadd4954e5023bdfe69baa5d0451d908c61f8ac2086b7921`.
Apply only if current owner baseline SHA-256 unchanged:
catalogue `e1bee870de7cecf2ee15ee1deebaaca7357b6b98d2c5394106065abf62bdefcb`,
plan `1a424eddd5e27ddb11b3f46282b82b0d91ad4f5d40d6cd88076006639a15f55c`.
Root integrator must qualify its actual combined Apple SDK source and
phone behavior; no production merge or app change here.
