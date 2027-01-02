# Pearl Viaduct — independent native fourth-route candidate

Target: the authentic original `ridge3`, `downhill/3/layout1/1`, 2,400 m,
stock ZXC31 Sport/clear/standalone practice. No new application, route
alias, menu activation, score eligibility, network, public package, web or
Capacitor change. This lane's generated Swift is a private source projection
on the exact `Ashley@f1aa3487425a3bc888fb782f05aaa6e17c4d981a` 435-leaf graph.
Reuse the single existing pass integrator. Only route-specific nominal
owners and their existing typed rail/crest overload pattern are added to the
private test projection; all original owners remain byte-exact.

## Independent original baseline (2027-01-02)

- Source `2bb35b1ea71b80acae63d5effbf8e616adc08274`, tree
  `bdbde5d7dbbece7035d350a02891de8e59e17daf`, Node 24.24.0.
- 4,801 centreline pairs, 10,459 geometry probes, 1,201 render rows.
  The common start ends at 68.5 m: 4,664 of the 4,801 original samples
  differ from *each* of Canyon, Saffron and Foxfire. Native sampler data
  uses the authentic Pearl centreline, not a reskinned other course.
- Original source full-gas feedback lost traction and stalled at 1,088 m
  (six hits). A separate bounded-speed control completed 2,500.075 m in
  11,176 committed ticks, no hits, no takeoffs/landings. Seam at tick
  10,740, station 2,400.014 m. Both original independent Drift instances
  agreed on every state, not just endpoint. This is a grounded source
  baseline, not a qualified native flight, race, score, or gameplay result.
- Original Three.js 0.187.0 scenery and actual road WASM exporter produced
  20 unique source sections, 85,972 body vertices, 99,462 body triangles,
  3,279 halos, and three authored skyline layers. 881,979 decoded mesh,
  index and window words checked; all 3,005 upward clearance probes had
  no intersection within the 2.1 m test interval. The exact original
  Canyon binary remained byte-identical as a positive control. Source
  rolling road: 50,414 vertices and 93,600 triangles over the three-lap
  sampled ribbon. Pearl dawn palette, real source geometry and materials
  are pinned, not a tint substitution. No Metal renderer claim.

## Actual native host result (Swift 6.1.2, Linux x86_64)

`PEARL_NATIVE_GEOMETRY_PASS`: 240,557 numeric comparisons, maximum
absolute residual 1.4210854715202004e-14; 4,801 exact centerline rows
and 10,809 exact Float32 render words.

`PEARL_NATIVE_FULL_GROUNDED_DRIVE_PASS`: 11,176 committed native ticks,
2,500.075203948156 m, seam at tick 10,740, 860,625 strict numeric
comparisons, maximum absolute residual 1.2241798685863614e-9.
The typed rejection cases passed. No Apple SDK/Metal/UI or product activation
follows from this host proof.

## Reproduction

Use one fresh scratch output and a clean source checkout containing the
exact prior commit above. `BASE` is the independently reconstructed exact
435-file visible candidate, `MODULES` contains the exact locked Three.js,
`ASSETS` is the actual old product resource root:

```sh
node generate.mjs "$REPO" "$OUT/source"
node drive-oracle.mjs "$OUT/source" "$OUT/drive.json"
node export-scene.mjs "$REPO" "$MODULES" "$OUT/drive.json" \
  "$ASSETS/CanyonFullScenery.json" "$ASSETS/CanyonFullScenery.bin" "$OUT/scene"
python3 -B materialize-native.py "$BASE" "$OUT/source" "$OUT/native"
bash check-native.sh "$BASE" "$OUT/native" "$OUT/source/oracle.json" "$OUT/drive.json" "$OUT/native-check"
```

The native check uses the previous strict cumulative tolerances, exact
categorical state, exact original geometry bits and source-command replay;
wrong identities, layouts, direction, vehicles and online scopes must
refuse. It does not publish an executable or a player-facing mode. Apple
SDK/Metal resources, real four-route menu authority, live native Stage,
old-route draw/physics A/B regression, physical device, and a reviewed
product package remain separate gates.
