# Last Light: complete original course, actual source clock and native ownership audit

This is a private source-only qualification, not an app change. **Do not expose a Last Light launch option, a new drawable, a synthetic travel receipt or a new physics owner.** The 9c9b605 original course and all 82 transitive source dependencies of the actual City/LastLight entry used here were verified against their Git blobs in that exact source tree; no source file changed. Ashley branch a7ab8fcb2ad7b28736a04235963f677411ac3397 supplied those same bytes and existing native course/menu/round sources.

## Exact inputs and reproduce

- Authenticated published Build58 IPA, GitHub artifact 18378722347 / run 53082162423, inner IPA SHA256 ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1; verify independently extracted executable, manifest, scope48 terrain and all 48 height+tile metadata rows against 324-owner source archive.
- Actual original full-source-input artifact 18351261047 / run 53016917648, unpacked directory containing collision-source.json, height.bin, bends.bin and last-light-height-coverage.json. This source archive stores the whole city, **not** qualified native gameplay. All leaves used are separately pinned by expected SHA256.
- Ashley checked out repo (all src files and native/ios/solo/last-light working tree). Other private source scope descriptors read as exact tracked Git files; source-pins.json authenticates the actual original input closure. No SDK, browser, GPU, fake travel or injected player poses needed.

Node 24.24.0 and Python 3, no npm install. Run:

```
bash check.sh ASHLEY_REPO BUILD58.ipa FULL_SOURCE_INPUT_DIRECTORY
```

The check regenerates the source-only receipt to a fresh temporary directory and compares byte-for-byte, with a wrong-donor negative control. No repo write, no new IPA, no Swift/native execution.

## Results and limitations

285/289 grid points are admitted by the original source `clear()` and connected; 4 solid-blocked points are excluded. All 521 undirected (1,042 directed) original links, including BFS IDs and adjacency order, regenerate the embedded Swift graph verbatim. Actual original source clear predicates check all 23 interior points at the source's 5m spacing on each accepted edge, plus the 10 omitted adjacent links. The acceptance of these original discrete movement witnesses is **not** a continuous collision or native physics proof.

Each original node requires all four adjacent 9m footprint owners. The union across all 285 equals all **324 district IDs**; every edge footprint matches the older exact height-address witness. This means all those owners must be admissible from authenticated storage, **not** that all 324 must be resident concurrently. The replayable pure model of today's 9m need / 17m warm rule visits both directions of all 521 edges at exact ownership breakpoints and every distinct open interval, 11,462 states, 1,042 window changes, maximum **4 simultaneously resident owners**. Removing a new required owner per edge preserves prior window on all 1,042 refusals; 2,084 invalid/stale-center windows refuse. Geometry projection only, no Swift Stage execution, no future collision permission.

Address inventory only (not GPU or live physical qualification):

| Source scope | Nodes with complete 9m footprint | Directed edges with complete footprint | Missing canonical spawn halo |
|---|---:|---:|---|
| Published Build58 48 | 23/285 | 52/1042 | 152,153 |
| Private 48+152 | 25/285 | 60/1042 | 153 |
| Private 91 | 46/285 | 98/1042 | 152,153 |
| Private 134 | 68/285 | 152/1042 | 152,153 |
| Private 137 | 70/285 | 158/1042 | 152,153 |
| Full stored source 324 | 285/285 | 1042/1042 | none |

Full graph address proof must not be used as evidence that the actual City Stage can solve pool/ramp/stem/traffic/visual queries at all those coordinates. In particular 49 is just the exact 48 plus private 152 inventory, not a qualifying presentation route.

A new controlled source corner census uses actual private source cornerLine at each directed perpendicular transition and incoming gap 50,52.5,55m (5,694 attempts). 5,124 accepted; 518 prop and 52 solid rejections. Its 178,348 query attempts plus the source graph audit use actual City blocks/site contact data; raw source height words/triangular interpolation, both gradient components and original street distance numerically compared exactly at 190,850 unique points (763,400 exact Double words incl both gradients); ordered contact bins and 289 static owner lists match the full archive. Includes actual shaped source solids via original helpers, not flattening or a shortcut permit. This deterministic fixture only proves tested inputs, not arbitrary future turn geometry.

## Missing native runtime ownership, including ordering

Actual shipped ARM64 executable has the NativeLightRound/Course/Heat/HUD/LightEntryTicket names, as expected from the unified source graph. The selected menu publication still offers only City and one Downhill; it refuses every other mode choice, even though the catalogue and menu UI include Last Light. Repository call-site audit shows NativeLightRound instantiation exists only in its host tests. No current live mode dispatch, travel receipt, event input/heat ownership, rival rendering, or HUD binding.

More importantly, two independent real stock ZXC31 original City runs with full throttle (bots/solo, seed123, 1,152 actual 120Hz physical ticks each, no fake player state, no fake travel) exercise original LastLight.enter, actual City.travel, 288 heat steps each, honk in bots mode, charge, immediate rank effects and leave. Both actually warp from Orbital (0,127) to source slot(-3,-104), y0, warp0→1. Initial 9m halo exactly [152,153], so even the private49 cannot admit it. Neither leaving nor restarting the event is authorized by just selecting a menu item.

Every actual heat step observes the **previous committed physical pose**, before the current physics tick. All 576 observed pre/post poses differ when driving. At tick532, actual cell pickup causes rank2 and overdrive0.063 **on the very same physical tick**; bots run gains rank3/overdrive0.126 at tick984. Actual original honk creates a duel. Leave preserves true physical pose/warp. This is stronger than previous scripted-pose round tests, and shows why NativeLightRound.committed's after-commit seam must not simply receive the current/post-step pose. An eventual integration needs a single existing City tick owner to route pre-motion observation, stage heat/refill/rank effects, commit with real motion or retire on failure, plus ownership of warp, HUD, bots, resource/geometry and release. A separate fake mode must not implement an independent movement or timing loop. No Swift pre-motion candidate or native equivalence claimed here.

Do not expose Last Light until genuine 324-owner staged admissions across the original routes, runtime geometry for arbitrary actual arcs, original grid travel, real event presentation, rank/boost/pickup timing, cancellation/restart/retire, HUD, actual Apple GPU and physical-device tests are proven.
