# X41 — actual westward Helios refusal and next numerical contact slice

**Host/source proof only. No expansion activation.** Base public X40
`1ff7e316650b58575ec5a953b9366e63f4e57338`. No shared source, product,
player admission, 9m radius, cache, physics constants, NPC-only terrain
authority, rendering, app, IPA, or existing verification is changed.
Do not install this full foreign tile source census as a player archive.

## Actual original route and native proof

The X38 negative route starts at actual original `helios133` point
(-236,-180), stock ZXC31 / Sport / clear, throttle .4 and steer -1 for
300 ticks, then brake .85 for 300 ticks, exactly 120 Hz. X38 captured
just its first deliberately refused stage tick. Here the untouched
original City runs **all 600 ticks**. A separate disposable copy of the
original JS logs actual source groundLoad, floorAt, wall, street and
wheel-contact calls; the observed and unobserved full snapshots are
byte-identical. Nothing observed is used as a simulation input.

| Event | Actual source tick |
|---|---:|
| First actual ordinary foreign base-height sample (tile132) | 95 |
| First terrain center derivative needing foreign ±1m sample | 149 |
| Player center, floor, walls and nonempty street candidates enter 132 | 166 |
| First actual foreign wheel curb sample | 291 |
| First positive foreign wheel curb sample | 320 |
| Actual foreign street collision, stone object 2249 | 404 |

There are 616 ordinary base queries, 600 floor calls and 1,240 actual
wheel curb probes (592 positive). Source traffic strike counters increase
at 117 and 224. No nonempty foreign wall candidates on this exact route;
the separate full-tile census supplies positive wall/roof witnesses.

The unchanged actual native X36/X37 bounded owner matches all
**93 committed prefix ticks** under the established full-session
comparator. Tick 94 refuses a real physical query without partial
physics, wheel history, residency, revision, or lease mutation. Its actual
arrival preflight calls `selectGroundLoad` eagerly; the disposable
hash-pinned native *failure-only* observer demonstrates that the missing
forward base query is the exact next original tick95 groundLoad coordinate
(max coordinate delta 0.0). This is intentional conservative read-ahead,
not a new physics coefficient. Invalid admission of [132,133] and the same
failed-tick retry leave all committed state unchanged. The real unchanged
X38 current-footprint planner also still refuses at its initial state;
the independent fixed-owner prefix test is not a stage bypass.

## Narrow numerical slice and explicit counterexample

The existing separate X38 halo gives **72** bit-identical actual source
foreign base reads from current admitted center133 before crossing. For
**20** source terrain-only derivative points close to the seam, two
original ±1m samples (admitted archive + typed halo) produce the exact
original derivative bits. A clamp to the boundary gives a different answer.
All 41 shared Float32 seam words match. The existing actual contact
gradient query still refuses: these read-only facts are not a replacement
lease/owner or a general floor algorithm.

At tick166 the source center is (-240.0003449567548,-182.90887877578658).
Actual ordered street candidates are [2250,9462,9463], all absent from the
sealed X36 archive; later source candidates include 2248 and 2249.
The source actually hits 2249 at tick404, so deleting those candidates
cannot be a correct shortcut. The sealed halo refuses a *foreign player
center*; base/floor/volume/wall/street distance/street bin queries also
refuse. Beyond the read-only strip, actual source curb at (-251,-180)
is 0.21850602409638553m. A universal zero curb is incorrect.

## Source-grade foreign tile census (not a player package)

`marble132.source.json` captures the original full tile 132:
1,681 source height words, four area3 marble solids #322–325,
37 original owned/contact street records (all absent from X36),
256 actual wall bins and 36 street bins. It is explicitly diagnostic
and must not be interpreted by the physical loader. The current native
scope does not accept marble; relabeling these actual source shapes as
tower falsely adds .21m trim to the stock wall, verified via four actual
source single-collider projection counterexamples.

Actual source corpus executes both triangles of all 1,600 3m cells
(3,200 positions, including 1,600 whose street query takes the original
hairpin branch; all evaluated street distances equal the regular grid
in this cohort, 488 positive curbs), 96 floor queries (42 positive roof
supports), 672 volume checks (240 hits, 432 misses), 720 wall queries
(120 hits, 600 misses). No artificial geometry, clamped unknown height,
or empty street candidate set is used to extend the scope.

## Reproduce

From repository root, pinned Node 24.24.0 / V8 13.6.233.17-node.66 Linux
x64, Swift 6.4.4 on PATH and original Git source object available:

```bash
bash native/ios/city-lab/world/helios-contact-product-x41/verify.sh
```

Source revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
src tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Original oracle
`afe203ea88c65e995e4fe838982840cf24403e0cc8cb1eceb65bfaf5ae89e613`;
observed source queries
`fe42c5c08788bb32fb446241b00ed97f98b1869f3f366f0939ff745b6b5034c6`;
locked full tile census 245,515 bytes,
`871264e27fff884803e38d4653b4ec1550c7faff079f71e9ba510c2baca0f681`.
The original session comparator, exact X36 archive/traffic/checkpoint
overlays, and X37 mathematical reference are reused; the only additional
native observer is compiled in temporary host files.

Observed gate:
`X41_NATIVE_PRECHECK_WITNESS ... delta=0.0`,
`X41_NATIVE_PREFIX_MATCHED 93 ... unavailable ... tick94`,
`X41_TERRAIN_ONLY_SEAM_PASS 41 ... 20`,
`X41_ACTUAL_HALO_READS_PASS 72 ... foreign ... refusal`.

Next safe step, separately gated: bind numerical foreign base/terrain
derivative samples to the actual live contact lease, not merely a caller
coordinate; preserve current conservative stage refusal until a full
owner/route negative-control contract is proven. A player-centered 132
expansion needs actual marble solid, street objects including #2249,
traffic/GreenStart/Recover, curb/floor, and visual ownership qualification.
No Linux source proof constitutes Apple SDK/Metal or physical iPhone
gameplay/test coverage.
