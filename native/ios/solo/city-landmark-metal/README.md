# Original City SkyRail carriages and ReflexCore emblems

Optional post-glow qualification candidate, 291 Swift sources. No release,
new app, physics change, direct port change, new persistent IDs or save
writes. Existing Stage callers pass nil. Previous build 39 is unchanged.

- Authenticated original 672 carriage vertices / 1,008 indices and 636
  emblem vertices, exactly 28,032 GPU mesh bytes. Interleave exact original
  Float32 locations / Uint8 tint and Float32 linear emblem RGB. The original
  asset pack retains the normals/UV and all 70 IDs without changing the catalog.
- Rail uses the original facade fragment function from the actual
  qualified Buildings library and the existing shared resident textures.
  Tags 0 and 2 only, kind-2 carriage colors are already linear. No second
  decoding or fallback shader/mesh. The emblem is original MeshBasicMaterial
  vertex RGB (white diffuse, opaque, front-side, no tone mapping); source
  scene fog begins at 1600, well past admitted far 915. Hardware sRGB
  conversion happens once. Same shared depth, no new pass, extra target,
  queue or source clock. Vertex buffers immutable, bounded inline instance
  rows <=3840 bytes per draw, no per-frame mesh allocations.
- Rail uses the committed traffic clock. Original first-visible instanced
  sphere is cached per owner; do NOT sort from moving current row centers.
  Rail and parked cars use the SAME facade material, so rail must be inserted
  among actual parked batches, not always first/last. Preserve their internal
  order and rebind parked pipeline after rail. ReflexCore is inserted after
  moving traffic and before terrain inner. Receipts verify both instance
  counts inside the existing command and order.
- Original Three r187 replay: 1202 actual source views, 2360 exact rail
  matrices/colors and 687 badge matrices/IDs. First-visible cached sphere
  and depth keys exactly equal (maximum residual 0) in native Swift. Separate
  synthetic simultaneous-visibility controls combine actual rail and the
  four exact initial parked cache centers: insert before all 273, between
  middle batches 4, after all 450. Those are ordering controls, not new
  physical driving routes. Five invalid-count/stale/invalid-key controls.
- Relic qualification accepts an explicit read-only hunt snapshot; nil skips
  them. A found ID disappears without resetting or changing the ledger.
  Actual live collection owner still not connected; no player save mutation.
- Apple CI: actual iPhoneOS typecheck/Metal compile, original source material
  and mesh raster over 20 actual recorded cameras, then actual bounded
  Stage A/B initial frame with matching terminal and source snapshot. It
  reports counts and changed pixels (zero if selected scene has no visible
  landmarks); fixture raster separately requires both meshes visible.
  No device screen presentation, live gameplay or IPA.

Sources are exact isolated overlays on existing Agent X owners. Do not
activate until earlier glow and these Apple checks, expanded material /
physical / visibility scope, live relic ledger and physical phone tests pass.
