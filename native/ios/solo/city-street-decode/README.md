# Build55 immutable street-placement decode/point allocation candidate

One source file only. Original Build55 final 344-source graph SHA `726f201c42a31b5f60e9b18d2a44eaba1ee976405d16334557adb81ba1772591`, current 41 hardened graph `cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22`. `CityX44StreetPlacements.swift` identical SHA `5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94` in both. Candidate `ff955bdb1def1a67ad79fff029f54440578b7fa2fb2ab14e8ec96f659df19d44`.

Current row decoder performs immutable rotation columns, RGB palette conversion and signal delay load before range/frustum/hidden/capacity checks for every candidate static prop. Candidate keeps exactly the original sealed `Data` backing, 705,752 bytes. Decode only existing spatial fields `id,kind,x,y,z` initially; after all identical original predicates pass, decode exact existing remaining render fields using same offsets/conversion, no second spatial read. Original cold pack validation still decodes every complete row. Glow indices are all emitted (extinguished y=-4000 remains), reserve exact resulting ID/word count and append two words individually instead of temporary two-element arrays per point. No new persistent typed cache, geometry, material, texture, radius, LOD/opacity, batch order, physics, frame rate or authority. No extra persistent resident bytes and fewer structural temporary arrays; **allocation counts were not instrumented**.

## Verification

```sh
SWIFTC=/tmp/hwy-swift-bin/swiftc bash /tmp/hwy-build55-street-decode/run.sh \
 /tmp/build55-final-integrator /tmp/hwy-swap/owner \
 /tmp/hwy-build49/ipa/Payload/HighwayNative.app/CityComposedVisualAssetsV1/StreetMeshes/street-mesh-catalog.v1.json
```

Runner canonicalizes owner checkout because the existing secure placement loader rejects symlinks. `make-host.py` extracts actual pinned selector and exactly same original source coordinate math, SHA implementation, signal calculation, hit struct/limits. Both baseline and candidate execute same private select function through controlled qualificationReduced wrapper. CPU model lookup fixture reads SHA-authenticated original manifest and capacities; no geometry/Metal/Stage authority created. Actual pack is loaded and authenticated by both original/candidate classes. Original source `SourceDynamic.v1.json.gz` raw SHA `9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7`, source expected `SourceStreetViews.v1.json.gz` raw SHA `628eb7e70e788089abe100fd8bfc267983bab2d16fe0306ca80730b4f5b91888`, source placement payload SHA `e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960`, mesh catalog SHA `bfd01d17c572ccdcbd2b3ef10c0affcd1495a96419eec43afa9932c2826ab27e`.

Green: 1,202 authentic original source driving views, 5 original translated control views, 426 explicit synthetic damage/hide/regrowth/glow branch fixtures from actual visible IDs (not live hits). Exact ordered source batch IDs and original source SHA of every original matrix/tint/event; baseline/candidate byte-identical all output words including signed-zero and glow. 41,554 opaque rows, 153,488 glow rows, **2,225,200 Float32 words exact**, 6 malformed/tampered input rejections. No renderer/physics admission or visual downgrade.

Same-process optimized Swift host alternating ABBA/BAAB 12 runs (6/variant, 1202 actual views each, no hashing inside measured loop). Baseline median **13.6476045 ms/1202 views** vs deferred **9.3480215 ms/1202 views** (31.5043% selector-only; absolute ~**0.00358 ms per view** Linux host). This is a genuine micro-path CPU result but **not a material whole-game FPS fix by itself**, no Apple GPU/device evidence. No memory/profiling claims beyond structural retained backing.

## Integration owner

Only the City street placement/selector file may change; `overlay.py` regenerates exact candidate from pinned source file. Do not copy separate host projections into product. Current hardened41 file byte identity allows carrying candidate forward only after normal graph inventory update and appropriate Apple SDK/actual unchanged scene tests. No shared Stage physics, command proof, CI release, Bundle ID or render quality changes. Parent should prioritize real device command-latency diagnostics and actual GPU work first; this is a low-risk source microoptimization for future verified inclusion, not a 60 FPS guarantee.
