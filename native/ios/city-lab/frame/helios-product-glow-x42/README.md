# X42 / original building glow layer (isolated)

Reviewed combined source `374ff5795a0d04923d187716cd58708c8c1cbd8e`.
Original City v4 commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
source tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187.
This is the actual separately emitted building point layer, not a screen
overlay, new random lights, simulated animation, replacement geometry,
street impact glows, collider, stage/application activation or IPA.

## Exact original resource

The original source `makeBlocks` runs all 324 original block producers
and the actual Three `nightlife.js lights().finish()` BufferGeometry.
No geometry reconstruction from positions in a screenshot or expected
count. The output contains **3,943 original points** in exact source order:
Float32LE XYZ and extent, normalized Uint8 RGB, one zero alignment byte.

- `BuildingGlow.native.bin` (78,884 bytes; SHA-256
  `e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764`).
  24-byte header H W B L G W 1 NUL followed by four UInt32LE (schema
  1, count 3943, stride 20, City version 4); then 20-byte immutable
  vertices. The loader independently reconstructs original position,
  tint and extent byte streams and checks their exact SHA-256.
- `BuildingGlowManifest.v1.json` (1,559 bytes; SHA-256
  `3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25`).
  Exact source/material/blend/point identity and activation=false.

Only these two data leaves (80,443 bytes) belong in a future separately
qualified runtime resource owner. The GLSL files, proof scripts and
compressed witnesses are not runtime resources. No existing X41 asset,
X35 resource, product builder, native stage, renderer or Ashley asset
changed. The Metal shader is a separate compile input.

## Actual source visibility and material

The source `prepareGlowWindow` is executed on the 1,202 X41 sealed
moving-source camera/eye/reach records independently. Its original 60 m
eye cells, reach-step 24/hysteresis, immutable 32-row X/Z packet bounds,
periodic torus ties, lower-bound inclusion and source primitive order
are retained exactly. The source selector count matches the former
missing 110,186 submitted points; the new witness includes **every ordered
point ID**, 143 distinct selected point IDs. The actual Swift source
selector matched all rows and rebuilt only 8 windows across the actual
moving sequence; rejected invalid coordinates/reach, foreign owners and
corrupt payloads. Fourteen separate source seam/reach/hysteresis control
views are geometric controls, not additional admitted player starts.

The original GLSL nearest-image projection, normalized tint squared,
near/far smoothstep fade, exact perspective point extent (1…128 px),
source depth offset, radial alpha and unchanged Three non-premultiplied
AdditiveBlending are translated literally. **There is no clock read in
the original point shader**. No invented pulse, timing or material.
Metal uses the existing sRGB color/depth attachment formats and
non-premultiplied SRC_ALPHA+ONE RGB / ONE+ONE alpha, depth <= with no depth
write, and only the established GL-to-Metal clip depth conversion.

Important: source building.glow follows street.glow in all 1,202 views;
it precedes player.optics in **544** and follows it in **658**. The caller
must bind the actual accepted current camera/run/material/transparent
order. Always appending this layer last would be wrong on the actual
source. No static order or new frame permission is invented here.
`CityBuildingGlowMetal` encodes into the separately owned existing
encoder. It has no command, pass, clear, wait or presentation authority;
it keeps one immutable vertex buffer and reuses an immutable index
buffer while the source selected rows remain unchanged. Prepared receipts
retain their buffers for the caller's command lifetime; no live mutable
index buffer is overwritten behind an in-flight packet.

## Source and CPU proof

From repository root, actual pinned Node v24.24/V8 source environment
with locked Three 0.187.0:
```sh
D=native/ios/city-lab/frame/helios-product-glow-x42
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$D/capture.mjs" --check /tmp/x42-glow-source.json
SWIFTC=/path/to/swiftc bash "$D/tests/verify-host.sh"
```

Two source recaptures were byte-identical. `SourceGlowViews.v1.json.gz`
is proof-only (163,061 compressed bytes; raw 1,171,754, SHA
`59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93`).
Actual source GLSL r187 vertex executed in Mesa GLES3.2 llvmpipe 25.0.7
transform feedback for **all 110,186** source points, not a manually
fabricated GLSL reference. Full TF SHA-256
`85d851faad769967da6cb870f5568a8c6a18b297cc3430dc6bf3507c5b7d10de`.
Optimized Linux Swift independent Float32 host reference: exact GL clip
position and point size across 110,185 matched rows, max hue error
3.5762787e-7. One specific Float32 smoothstep boundary counterexample
(view 63 point 2667, Mesa hue ≤5.961e-8, source clip x≈−173,
y≈107, w≈22) emitted a point outside the GL clip volume while host rounded
fade to zero. Both are clipped before rasterization. The test only allows
an explicitly near-zero and provably offscreen other clip; all potentially
visible discard decisions remain exact. No shader approximation or
threshold widening was made. 72,073 hidden + 38,112 active + one proven
offscreen numeric boundary. Actual source shader mutation negatives
(depth bias, squared tint and reach fade) changed 458 / 458 / 381 sampled
outputs. Sixteen typed payload, coordinate, identity and bound refusals,
plus independent immutable alias and wrong-owner checks.

Actual original GLSL fragment and additive/depth draw executed in GLES
on the source first view at 896×414: 18,838 lit pixels, all brighter after
additive redraw; depth=0 occluded every pixel. Render SHA (actual source
RGBA) `5b11c7a9864e9d457e27f70ce1c887d85727e2c89db45862a629ee49199c2c17`.
This is a source GPU/software-driver reference, not iPhone performance.
`SourceGlowProjection.v1.bin.gz` stores the actual source GPU-derived
sample over 15 views including the boundary case, raw SHA-256
`939e007cc4dac274294b9474663091111684e4ba1a70f5ec58004fda197ecfda`;
gzip SHA-256 `1ff466d7f6650c99899ad014d16ab092496144afa596802ac2266b218f6dce90`.
The host proof re-generates the exact sample on the recorded Mesa profile;
different GPU drivers need a separately qualified numeric comparison.

## Apple test gate (not executed here)

```sh
bash "$D/tests/verify-apple.sh"
```

The test is prepared for an actual Apple Metal device: compiles the new
MSL, runs the same material evaluate function via compute against the
15 actual source GLSL views, checks source clip/hue/extent and exact
potentially visible discard, then executes real indexed point draws on
the actual sRGB/depth targets, including additive redraw and depth
occlusion. It does not claim exact cross-device raster pixels; source
visibility and shader expression remain fixed and actual Apple output
must be measured. Linux host success did not compile or execute Metal;
this separate Apple gate and current accepted shared-frame integration
must pass before removing the X41 buildingGlow blocker. No IPA/device
performance, Relic, skyrail, dynamic street or overall playability claim.
