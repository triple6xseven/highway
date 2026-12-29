# Original fleet body accessories

33 registry vehicles × 28 original choices. Every vehicle has 22 additive
meshes, five Stock rows and the intentional **Wing None** row (no added
triangles, suppress the authored wing). The ID is `vehicle.<legacy integer
ID>.<slot>.part-<original part ID>`, separate from the content-addressed
binary. Codes come from the original `fitPart` and native `NativeBodyKitCode`;
negative, malformed and ambiguous code values are not silently normalized at
the new native resource boundary.

## Offline build

Use Node 24, locked JS dependencies, and the exact source tree pinned by the
existing stock fleet. The stock artifact (`fleet.json`, `meshes/`) must
already exist and independently pass **FleetStock**. The accessory artifact is
a separate directory, not changes to that artifact or generated Swift blobs:

    bash native/ios/appearance/pipeline/fleet/accessories/verify.sh \
      /tmp/accessories-fresh /tmp/fleet-stock-qualified

This creates immutable `accessories.json` and `meshes/<SHA256>.bin` for
native admission. It obtains actual single-slot geometry via `makeCar`,
`customize`, and the original `tailoredBody`. No copy of an earlier
vehicle, heuristic LOD, hand-built primitive or fabricated fallback. The
authoring output uses the same compact opaque layout as FleetStock:
`HWNMESH1` header, layout `0x464c5401`, stride 28, Float32 position,
normalized original Int16 normal, original half-float finish, UInt16
corners. Material semantics remain source tags; no baked repaint or
modification to the stock body/optics/wheel resources.

An independent reader compares the real original single meshes to binary
bytes, then re-creates **all 5,400 original valid kits per vehicle**.
It verifies the complete combined stock prefix, stock-wing cuts, every
ordered accessory vertex component and rebased index corner, and the
source's four visual lateral wheel offsets. Source order is *not* naïve
slot order: signature pieces, workshop front/rear, legacy negative-side
slot runs, positive-side runs, then legacy wing. Legacy side split indices
and vertex boundaries are independently checked against the actual source
combination. Native Swift then compares every ordered plan tuple directly
with the generated oracle stream. No approximate triangle-multiset proof.

Host test: real compiled Swift, all canonical plan combinations, malformed
manifest/kit/digest rejection, foreign stock digest rejection, rollback on
truncated resource and injected partial upload, and repeated selection.
On actual macOS with Apple SDKs, the script also emits the iPhoneOS module.
Pass `--metal` as a third argument to qualify actual Metal private GPU
blit/readback of each of the 575 unique buffers; it requires genuine Apple
Metal and does not prove a rendered frame or real iPhone performance.
Don't rerun stock qualification needlessly: the stock artifact's checked
catalogue is verified and all 33 stock bodies, counts and cut ranges pinned.

## Integration boundary: owner only

The renderer owns the proven stock snapshot, its current vehicle, command
buffer custody, visual pose/stance, shader, camera, optics, and physical
state. It must confirm those independently; a string passed into this
owner is not an installation receipt. Example:

    let accessories = try FleetAccessoryMetal(
        directory: accessoryFolder, stock: validatedStockCatalogue, device: device)
    let selected = try accessories.prepare(
        vehicleID: installedStock.car.vehicleID, kit: requestedKit,
        stockBody: installedStock.body.digest)
    // Stock body index ranges: selected.plan.stockIndices (skip removed wing)
    // Ordered accessory span: selected.plan.ordered; lookup immutable
    // selected.parts[span.digest], bind its geometry offsets and resource.
    // source index offset = part.geometry.indexOffset + span.indices.lowerBound*2
    // same compact opaque vertex fetch descriptor as FleetStock layout 1
    // selected.plan.stanceMM is ONLY an authored visual lateral displacement.
    // Do not change collision widths, wheel steering/roll, or vehicle physics.

Selection only prepares the bounded set of unique active buffers; unchanged
geometry is reused from the previous selection; identical requests do no
read or upload. On any failure, the last published immutable selection remains
installed in the preparation owner. No per-frame JSON parsing, mesh assembly,
GPU allocation or all-fleet cache. Caller retains command snapshots until
actual GPU completion. No actual City integration, material draw proof,
scene activation, new app, IPA, or shared-renderer change is claimed here.
The stock material profiles (legacy vs ZXC PERIOD_COAT), lighting and
optics still belong to their corresponding verified runtime renderer.

## Measurements at pinned source tree

- 726 original part rows; 575 unique binary meshes; 6,470,424 bytes,
  versus 8,479,208 bytes if every row stored separately (23.69% less).
- Manifest 252,600 bytes; SHA256
  `24e690fc3009f9ccb9bbf2d249b02292e4db0d57ce53f024c30d1b6ec4ec9a14`.
- 2,611,880 original single-component matches and 536,508 original
  single-index corner matches. 178,200 combined source bodies, 531,517,680
  ordered accessory corners and 712,800 independently checked wheel
  offsets. 164,472 plans contain a decreasing slot number, proving that
  grouping by slot would reorder source faces.
- Maximum selected packets 115,480 **packed bytes (including headers)**,
  at most nine ordered accessory spans. 40 authored stock wing-cut ranges.
- 4,779,360 typed Swift plan words matched the independent exact source
  stream. 3,960 identical reselects caused zero new reads/uploads. The 33
  signature-kit → Wing None transitions also reused all surviving parts
  without uploading. This is measured in the host resource transaction
  harness, not a physical iPhone memory, FPS or thermal result.

### X44 owner graph addendum

Add exactly `native/ios/appearance/pipeline/fleet/accessories/FleetAccessoryResources.swift` and `native/ios/appearance/pipeline/fleet/accessories/FleetAccessoryMetal.swift` to the explicit `integration/x39/wave-sources.json` list **in the owner's disposable integration candidate**, after the previous 220-input garage graph. Do not glob `FleetAccessoryChecks.swift` or alter source ownership. This isolated stage does not repeat the preceding whole Garage SDK or enable a generalized stock/material path. Each vehicle still needs its compatible material and real stage resource qualification before exposing a working car or edit receipt. Existing ZXC-specific live shader proof remains distinct from this generalized compact asset format.
