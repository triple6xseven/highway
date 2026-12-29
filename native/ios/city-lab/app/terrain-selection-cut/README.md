# X29: keep CPU terrain selections tied to the actual City session

This is an isolated developer component, not a shipping app change. It joins the
existing qualified local Recover adapter to the existing X28 CPU terrain selector.
It never steps physics, chooses a car kit, creates a Metal command, admits a
drawable, reports a display time or promises a physical iPhone result.

**What changes:** the CPU terrain selector previously needed its caller to cut an
epoch manually. A completed camera/terrain selection is now valid only on its
own current stage run, current request, source tick, recovery warp, effective
look and selector receipt. The stage supplies the physics origin; a different
origin cannot be substituted. Requests are one-shot. A new resize/rotate
request invalidates the old one immediately, including A→B→A with identical
coordinates and time. A stale asynchronous camera response cannot invalidate
the new request. An explicit successful Recover cuts terrain evidence. A refused
Recover leaves the current selection and controls alone. If focus or the stage
run changes externally, the next request or currentness check observes the actual
adapter and rejects old evidence. CPU work cannot authorize rendering.

The owner is generic over the appearance snapshot; it asks the actual appearance
owner which snapshot is effective. There is no new look store/cache, equip
mutation, reset-on-Recover or authority to discard a pending kit. In the host
test, a synthetic old command uses the **existing** stage event reducer and
retains A's exact selection and look while B is prepared. Recover retires A's
pose, **not** the equipped appearance or a pending cosmetic decision. An explicit
cosmetic commit can make B effective before A's old terminal. Only the exact
terminal releases A's retained record; an equal-tick, wrong-epoch terminal is
inert. It cannot reset B, generate a frame or resume the physical simulation.

There is deliberately no runtime submission/retirement interface. The old
command retention methods are under `HIGHWAY_CITY_STAGE_HOST_ONLY` only. Real
integration must bind the qualified camera owner's actual optics and retain its
actual buffers/commands until Metal terminal drainage. This test neither runs
Ashley's Metal asset store nor links the project target. Look authority is the
actual unmodified Ashley `ZxcAppearanceSelectionOwner` from `fc5f2e3`, tested
with the same deterministic in-memory store fixture used by its own source
checks. Pinned inputs are read via Git; no Ashley source changes or vendoring.

## Reproduce

Base: `6e312a7b9b02403c2ee4ea33905c7110a9d93205`. Use the original JS source object
`9c9b6057e748332cb172de3b7a96a4158debb9c6` and pinned Ashley object
`fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f` in the local repository.
The host verification script performs no network access. For a shallow clone
missing those two historical objects, fetch them once from the same public
repository before running the offline check:

```sh
git fetch --depth=1 origin 9c9b6057e748332cb172de3b7a96a4158debb9c6 fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
```

This does not check out or change the Ashley branch. The test verifies its
appearance subtree `6bd93c11701b2041c759f6105c1597246fc93d60`, copies the
three pinned owner compilation units and the exact host-test store declaration
to a temporary test directory only, and deletes that directory after testing.
There are no new production dependencies or packages; the generator uses the
original project's existing Three version. The generic component has **no**
compile-time Ashley dependency or read permission into another checkout.

Prepare the unchanged X28 `TerrainRegions.bin`, original 14-file legacy
and 2-file advanced packages using their existing source owner instructions.
The test refuses unknown fixture bytes; no generated package is committed.
One CPU host example, on canonical Linux x86_64 Node 24.24.0, Three r187,
Swift 6.4.4, with `HIGHWAY_NODE_MODULES` pointing to the exact original
dependencies if not under the checkout's node_modules:

```sh
lab=native/ios/city-lab
q="$lab/app/terrain-selection-cut"
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-recover.json --recover
node "$q/source-cut-camera.mjs" /tmp/oracle-recover.json /tmp/cut-views.json
bash "$q/verify-cut.sh" /tmp/cut-views.json /path/to/CityTerrainVisualContextV1/TerrainRegions.bin \
  /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1 --negative-controls
```

The canonical Recover tape is 66,157,197 bytes, SHA-256
`02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`.
The camera witness for **recover-initial-twice** is
`bd46c3f1cc3d69d003474ad166d3aec017f8c3bac8ee8b9633efdec018e810e1`.
It runs the original Three frustum and original terrain draw selector over
controlled camera paths at original source positions, not an installed
live Chase camera. Source expected state is never imported as physics input.
Only original raw controls enter the existing stage after its two real
same-clock Recover actions. 120 further physical ticks, 129 native/source
selection comparisons (including repeats), 4,587 ordered patch/owner/Float32
origin rows. The 126 source records contain 4,476 rows; the larger check count
includes deliberate repeated looks. All eight bin lists are compared, but
inner step-2 is empty on this particular route (the X28 corpus covers it).
Two clean source runs produced identical 238,085-byte views files. Same-code A→B→A, wrong physical origins, foreign contexts/runs,
late camera results and incorrect terminal identities are negative controls.
The six temporary source mutants must compile and fail the targeted semantic
check; a compile failure is not counted. Linux CPU only. No Apple SDK, GPU
readback, device timing, full-city playability, or FPS claim.
