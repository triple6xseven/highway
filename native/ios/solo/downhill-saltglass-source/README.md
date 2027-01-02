# Saltglass Causeway: original layout2 source-only qualification

This lane does not change the browser game, native app target, shared source, route
publication, Stage, renderer, Metal shaders, archive, or installed build. It
generates a private composition from the exact selected prior Swift graph. There
is no product admission in this lane.

## Immutable inputs

- Original revision `2bb35b1ea71b80acae63d5effbf8e616adc08274`, original source
  tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`. Node 24.24.0 on x86_64.
- Parent source qualification #83: `f94d5e864c8f7a58cfd644943b546ace52573a73`.
  Run 53281755426: source, physics and Metal jobs completed successfully.
  `PRIOR-QUALIFICATION.json` pins the job and artifact IDs and prior graph
  receipt. This is prior evidence, not proof of this new change.
- Prior #82 selected graph: 460 leaves,
  `0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207`.
  Exact #83 overlay: 10 leaves; composed graph: 468 leaves,
  `c5c077a825636512c72726b544a8361ad963250fdb9ece51d44847606423f340`.
- Candidate: 469 leaves,
  `7e612926631837f1860708512f05634aa1f86b2f8a0e58741cc87b8c53e0f90f`.
  Five replacements and one new generated source; all private leaves in
  `NATIVE-GRAPH.json`. All 14 original fixture bytes and six exact Ember control
  fixture bytes pinned separately, not regenerated from this native implementation.

## Actual source and native-host evidence

Saltglass Causeway is original `ridge8`, index 8, layout **2**, downhill
direction 1, course version 4, stable route `downhill/8/layout2/1`. Its centreline
is 2400 m, half-width 6.4 m, unbanked and undivided. The authored vertical drop is
31 m, not the legacy 139.2 m. The 16 headings, 3 harmonic terms and 4 crests
are original source data. The bridge at [704,1030], three lookouts, salty
basins and sky are not substitutions from another route.

`generate.mjs` reads original `mountainSampler`, `tougeCourse`, authored route
data and contract; it freezes 4,801 exact little-endian centreline bit rows,
10,396 detailed analytic probes and 1,201 Float32 render rows. For each of
the eight prior routes, 4,664 centreline rows differ (first at station 68.5).
`drive-oracle.mjs` drives two independent original game model instances via
the original fixed step, checks equal state at every tick and continues the
actual Practice road to station >= 2500. It records input plus full state.
These are three original analog input tapes, not a terminal timed Trial, touch
replay, live device, or fabricated flight witness.

Local Linux Swift 6.2.3 host ran the private generated source in a single
existing ground/contact route transaction and independently the common practice
route owner on every tick; receipts and snapshots matched exactly between the
two native entrances. Numerical comparisons to original states:

| source case | ticks | seam tick | hits | touched ticks | first hit |
| --- | ---: | ---: | ---: | ---: | ---: |
| clean | 11027 | 10591 | 0 | 0 | none |
| tight-rail | 11034 | 10598 | 1 | 13 | 8717 |
| high-speed-no-flight | 7927 | 7618 | 1 | 94 | 4077 |

Total: 29,988 physical ticks, 2,249,313 numeric comparisons, measured maximum
absolute error 4.93e-11; all 29,988 direct/common-native pairs equal.
Geometry: 239,108 numeric comparisons (max 1.43e-14), 10,809 Float32 words
and 4,801 bit-exact planar rows. No actual source takeoff, landing or roll
occurred in any of these tapes. Even the fast original replay remained
grounded; the measured native lift ratio was <0.104. Do not infer implemented
flight from the word “high-speed.”

The private materializer generalizes the previous Ember route, rail and ride
implementations into the same typed, unbanked/undivided corridor pieces,
not a new solver, runtime, stage or executor. Only the exact Ember and
Saltglass spec metatypes have authority. The old Ember API remains a typealias;
the stock force, integration and rail transaction remain shared.
Saltglass preserves the ordered original authored vertical arithmetic and
uses its own immutable table, half-width, index and version. The route owner
accepts direction 1/layout 2 only for Saltglass. Negative controls reject
wrong layout, route, direction, vehicle, online scope, configured backing/flight,
and a fabricated same-field spec. Saltglass Practice PB remains intentionally
unqualified; no layout2 timed Trial, reverse, flight/landing physics, renderer,
or new product menu admission has been shown. A new corridor spec for a future
route is not automatically admitted by this implementation.

The exact old #83 Ember full geometry, clean, rail, and true flight refusal
checks rerun unchanged in the same host binary, via a pinned entry-point-only
wrapper (first true flight tick 321, 320 committed). The previous host
physics/Trial/ghost type graph (79 leaves with new corridor active) also
typechecks. See `LOCAL-HOST-RESULTS.txt` and `LOCAL-TYPECHECK-RESULT.txt`; these
are local Linux evidence, not GitHub or Apple results. CI reruns prior Aurora
grounded/rail/flight refusal and old #83 terminal Trial controls too.
No attempt is made to relax the earlier layout1 or PB/Trial admission gates.

## Authored source environment, not native renderer qualification

`export-scene.mjs` uses exact original Three r187 (package integrity + module
SHA pins), original mesh generator, road, sky, far horizon, ribbon and
landmark semantics. It first reproduces the existing qualified Canyon scenery
body bytes exactly. The route-8 output contains 20 sections (120 m each),
29,714 body vertices, 34,288 body triangles, 4,335 skyline vertices / 6,912
triangles, 261 far vertices / 387 triangles, 321,126 words, and a 1,062,646-byte
scenery binary. There are exactly 3 halo points and 19 empty halo sections
(0–18); no synthetic halos. The ribbon contains 3,601 source rows. Original
lap translation is [-94.35247589643762, -31, -2260.216863400571].
Original authored sky ridge squash is [0.13, 0.21, 0.29]; original far mist
reach is 505 m. Source environment receipt explicitly reports
`actualGPU=false`, `productActivation=false`.

## Reproduction

The lane workflow `highway-ashley-saltglass-source.yml` holds the entire
download/build protocol, including the immutable prior parent gate, old
artifact sources, package verification, exact source fixture checks, host
physics/mixed graph controls and independent arm64 iPhoneOS SDK subset.
No IPA is produced. Run on branch `ashley/native-saltglass-source-20270102`
descended from exact #83, with additional changes confined to these two paths.
Prior run/artefact mismatch or missing/changed inputs fail closed.

With the original Git revision and source app tree available, generate into
new nonexistent paths below an isolated directory:

```bash
node "$lane/generate.mjs" "$repo" "$fixtures/geometry"
for scenario in clean tight-rail high-speed-no-flight; do
  node --max-old-space-size=4096 "$lane/drive-oracle.mjs" "$fixtures/geometry" "$fixtures/$scenario.json" "$scenario"
done
node "$lane/export-scene.mjs" "$repo" "$modules" "$canyonJSON" "$canyonBIN" "$fixtures/scene"
(cd "$fixtures" && sha256sum -c "$lane/SOURCE-PINS.txt")

python3 -B "$prior/materialize.py" "$base" "$dual/ember/geometry" "$dual/aurora/geometry" "$priorOverlay" > "$priorReceipt"
cmp "$priorReceipt" "$prior/NATIVE-GRAPH.json"
python3 -B "$lane/materialize.py" "$base" "$priorOverlay" "$fixtures/geometry" "$overlay" > "$candidateReceipt"
cmp "$candidateReceipt" "$lane/NATIVE-GRAPH.json"
python3 -B "$lane/compose.py" "$base" "$priorOverlay" "$overlay" "$selected"
bash "$lane/check-host.sh" "$base" "$priorOverlay" "$overlay" "$fixtures" "$dual/ember" "$host"
bash "$lane/check-all-host-types.sh" "$selected" "$types"
bash "$lane/check-apple-sdk.sh" "$selected" "$sdkOutput"  # Apple runner only
```

The Apple SDK check compiles the exact 28 common mechanical Swift sources
with Ember and Saltglass flags into an arm64 iPhoneOS module, not a Stage or
Metal/product link. Actual Metal rendering with Saltglass source environment,
native Stage and input hookup, strict layout2 Trial/PB replay qualification,
native app publication, and actual iPhone device observation remain separate
work.
