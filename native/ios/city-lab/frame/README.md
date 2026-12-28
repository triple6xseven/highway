# City frame binding — inactive host qualification

Scope: the existing Helios Plaza orbital-atrium four owners (170, 171,
188, 189), City v4, exact original world `9c9b6057e748332cb172de3b7a96a4158debb9c6`
(`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`). No application,
Xcode project, GPU, release, network, gameplay, City-floor/contact solver
or native stage is changed by this lane. It composes the separately
qualified `world/CityTileArchive.swift` and the asset descriptor contract
without a third cache or a new simulation owner.

## Identity and lifetime boundary

* A physical placement key is **world source + City version + street
  namespace + original `site.id`**, with the canonical owner tile recorded
  separately. A contact-bin occurrence, nearest periodic image, visible
  render slot, imported mesh selector, LOD or asset revision is not a
  placement identity. The host scope has 12 original intact palms. External
  physics bin IDs 7961, 7964, 7965 are explicitly not additional placements.
* `CityFrameBinding` creates one existing `CityTileCache` from the exact
  `CityTileArchive` used to obtain immutable street collider evidence.
  The stage caller owns the cache's existing `begin/admit/retire` lease API;
  no independent mutable set of physical objects is introduced. In each
  admitted tile the binding checks complete palm ownership against
  `streetOwned`, not against broadphase `contactBins`. Missing tile or asset
  evidence is refused, not substituted with a fake placement.
* Install a structurally validated visual descriptor to get a new opaque
  presentation generation. The stable palm logical asset ID, external
  `city.street-plan.palm` collision contract and root pivot must continue to
  match. Mesh counts, LODs, bounds, materials, art source and payload hashes
  may change independently. Resource keys include generation, asset ID,
  LOD, source and payload SHA-256 declarations; all instances of one selected
  LOD share the key. Descriptor admission is **not** payload authentication,
  native-format decode, GPU residency or a memory/performance qualification.
* `frame` is constructed synchronously on the main actor from one accepted
  immutable world window, current visual generation and caller-supplied
  committed pose. Visible projected-size keys must be a subset of the owned
  placements. Empty visibility is valid and leaves all physical evidence
  unchanged, with canonical source angle/scale retained for future view selection
  without deriving them from collider or mesh geometry. Terrain remains the existing window's base-height receipt;
  no new authority or complete physical floor is implied. Column-major palm
  matrices use the original nearest torus image, source rotation/uniform
  scale and root burial of `.12 * scale`; convert to Float32 at presentation.
* Both a stale lease/window revision and a stale visual generation are
  refused before payload consumption. `withAcceptedFrame` is a synchronous
  nonescaping acceptance point. It is not a stage epoch, a clock, or a Metal
  GPU completion barrier. The app integrator must additionally enforce the
  existing `NativeStageModeCoordinator` ownership/suspension/drain and retain
  submitted immutable buffers through actual command completion. Retained
  old frames are captured values, not mutable simulation or usable current
  render authority. Their memory belongs to the retaining caller; no GPU or
  total process memory limits are claimed here.

## Source witness and tests

`fixtures/PalmPlacements.json` is a small **host witness**, not another
production world or geometry exporter. `tests/palm-source-witness.mjs`
archives only the pinned original JS/JSON source, verifies actual `forest.palm`
rows against `sites[id]` and owner districts, and constructs 84 source Float32
matrix-word samples on seven exact seam/periodic-image poses. It never fetches
or bakes any art, imports audio, or runs the game. The existing independent
Palm pack owner continues to own the authored mesh and qualified visual-hit/
regrow implementation. When joining that lane, replace this narrow intact
host transform with `NativePalmInstance.matrix` consuming the same original
placement IDs/angles/scales and immutable physical hit receipts. Do not copy
its geometry or make the renderer a hit/state owner. The fixture's original
angle witness is checked by the pinned-source verifier; the runtime structural
check alone is not a cryptographic proof of the original City JSON.

Run from the checkout (Swift 5 language mode, Foundation host):

```sh
sh native/ios/city-lab/frame/tests/verify-city-frame.sh
sh native/ios/city-lab/frame/tests/negative-controls.sh
```

The first command checks source byte equality, 84 exact model-matrix words
sets, stable physical metadata and IDs across seam/wrap and eviction/reentry,
source-owner membership, contact-only negatives, stale same-number restarted
lease, stale asset generation, failed atomic admissions and culling. A
metadata-only hypothetical 1-million-vertex authored tier and altered art
source/payload digest exercise detailed visuals without changing physical
identity, collider or intact transforms. This is a structural stress case,
not a claim that those vertices exist, were decoded, fit an iPhone or are
renderable. Negative controls mutate temporary code to bypass the world
revision, tie physics evidence to visibility and reverse an axis sign; the
original entry point must reject each with its named assertion.

Next vertical integration: consume the exact native Palm payload/instance
contract and original source placement witness, then feed the existing stage
adapter a scoped immutable terrain+Palm frame and actual Metal completion
receipt. A physical City step still needs the original `floorAt`, street
swept shapes and wall/mouth/ramp policy on the committed old/next positions.
Do not report a playable City mode or publish a new IPA from these host tests.
