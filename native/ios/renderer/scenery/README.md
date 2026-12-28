# Midnight Touge native scenery reference (data only)

`CanyonScenery.bin` and `CanyonScenery.json` are a deterministic extraction of
**actual** web route 0 (`Midnight Touge`, `canyon`, layout 1, descent) at source
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. The exporter calls the pinned
production `makeTouge(...).prepare()` and `passSky()`, not reconstructed
landmark recipes. The complete web source tree and npm lock blobs are
verified before building a temporary Git-archived oracle.

The 0–1100 m prototype drive is covered, including its torii at 28/174/866 m,
pagodas at 77/562 m, the changing-height wooded shoulder, Firefly Bridge
(600–776 m), the actual tunnel (976–1096 m), valley houses, rails, pylons,
lantern bodies and their authored lamp centres. The data includes the 120 m
sections directly traversed, plus only the forward/previous-lap sections whose
original indexed windows or lamp silhouettes were observed within a
conservative chase camera. Both 1,351-pose recorded drives were checked.
There are 15 source sections: indices 0–13 in lap 0, and 19 in lap −1.
This is not a full-route/free-roam or all-camera coverage guarantee.

## Exact data

| Resource | Count | Packed data |
| --- | ---: | ---: |
| Roadside/environment body | 107,714 original vertices | 2,585,136 B |
| Body triangles (indices retained in their original order) | 124,597 | 747,582 B |
| Original halo points | 2,139 | 59,892 B |
| Body and halo spatial window bounds | — | 53,472 B |
| Three original painted skyline rings | 4,335 vertices; 6,912 triangles | 117,864 B |
| Complete binary (with header/alignment) | — | 3,563,984 B |

Binary SHA-256: `d6fb8e7172e780795bb43165fc738319b932ce77a5fea9ffb0d94077856d7587`.
The selection oracle observed a maximum of 65,954 submitted body triangles
and eight sections at a time; it uses the original source index-window
algorithm at a 70°/2.4-aspect padded chase aperture, not native FPS or actual
GPU profiling. It deliberately includes a small edge/point-size margin.

## Binary contract and proposed native submission

- One little-endian payload. The first 16 bytes are 8 ASCII bytes
  `HWCANYN1`, uint32 schema 1, and uint32 total byte length. All manifest
  offsets are absolute, 4-byte aligned, and non-overlapping except that
  the explicitly shared skyline index descriptor is referenced by its three
  layers. Padding is zero. Each descriptor specifies `offset`, `count`,
  `stride`, `byteLength`, and SHA-256 of exactly those bytes. The entire
  payload has a pinned hash too. Validate IDs, counts, bounds, hashes and
  integer ranges before creating a GPU buffer; never accept an arbitrary path
  from the manifest.
- Body and skyline vertices are six float32 values, `x,y,z,linearR,G,B`
  (stride 24). They retain Three's actual float32 linear vertex colors,
  including authored shade gains. Do not clamp individual vertex channels
  before interpolation. Body indices are the original **local** uint16 index
  order (stride 2), with no triangulation or deduplication. Use a Metal
  `packed_float3` position + `packed_float3` color struct (24 bytes) and one
  immutable payload buffer, binding each section's `vertices.offset` and
  index offset. This avoids expanding a 24-byte unlit mesh into the car's
  48-byte normal-bearing format. Original scenery is double-sided and
  vertex-color based; the existing native road/car's lighting shader is
  **not** the faithful source scenery material.
- Section placements reference a source `index` and `cycle`, not duplicated
  buffers. Apply `route.lapTranslation * cycle` once as the model translation;
  all original position rows remain in authored valley coordinates. Upload
  each source section once. `body.windows` are the original six-float AABBs
  per 192 consecutive indices. CPU-select the first and last intersecting
  padded window (0.035 m source guard) against frustum and radial distance,
  then submit that single existing contiguous index range (including any
  middle blocks, as in the web renderer). Skip only proven invisible ends.
  No procedural generation, per-frame buffer allocation, sorting or GPU
  readback is needed. A shader must retain the source's full opacity until
  72% of its 335 m body range and dissolve through the rest if the original
  fade is ported; simply shrinking the CPU radius would crop art.
- The original scenery includes a low background deck and roadside mesh.
  It is beneath the dynamic road surface. Keep that real deck; when activating
  this asset, retire only the native prototype's **invented** shoulder/cliff
  and barrier strips to avoid duplicate/z-fighting shapes. The main road
  surface and its markings are a separate future source-material transfer.
- Halo rows are seven float32 values, `x,y,z,extent,linearR,G,B` (stride 28).
  The source uses its distinct additive, depth-tested point shader, 66 m fade
  start, 0.92×335 m fade end, and an 86-pixel maximum size. Data is supplied
  intact, not rendered yet. Implement a bounded instanced quad/point pass
  separately; don't replace the lamp body geometry or make the halos opaque.
- Skyline rings use their actual vertex paint and a shared 6,912-index,
  288-column ring. The source index array's second half duplicates the first
  solely to make wrapped draw ranges contiguous; export the first complete
  ring once. On native standalone route coordinates their world centre is
  the current route centreline plus x offset `sin(station*.00095)*layer*7`.
  The legacy OpenGL depth-pin is in the manifest; the equivalent Metal clip
  depth is `(1 + sourceClipDepthGL) / 2`. Preserve depth order and do not let
  the sky overwrite nearer scenery. The source procedural moon/stars/cloud
  shader, its rough texture, weather, local/deferred lighting and the entire
  dynamic full-resolution road shader have **not** been transferred.

The data extraction does not modify either existing app or the native
renderer. Bundle inclusion and Metal resources/visuals must be implemented
and tested by the renderer integrator. The first native screenshot with the
bare ribbon cannot be used as evidence that these assets have rendered.

## Reproduction and tests

From the repo with `npm ci` dependencies installed:

```sh
node native/ios/renderer/scenery/export-canyon.mjs --check
node --test native/ios/renderer/scenery/canyon-scenery.test.mjs
```

Use `--write` only when intentionally regenerating both artifacts. The
regression verifies all exported Float32/uint16 bytes versus the archived
source bake, exact original painted road edges, every spatial-window/index
bound, direct hillside/bridge/pagoda witnesses, deterministic regeneration,
and the guard sections' necessity. It also raycasts the **decoded asset** at
1,380 sampled low road-envelope probes (no intersections) and confirms all
three real torii overhead surfaces and tunnel roof heights (not a blanket
collision/physics proof). macOS Metal build/render and physical iPhone
performance still require their own gates.
