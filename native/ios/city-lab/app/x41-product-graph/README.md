# X41 exact native product join and nonactivation source graph

**Source graph qualification only.** No product build, resource installation,
app activation, signing, IPA alias, main or Ashley edit.

Two real public lineages diverge at `77631b4e98a22e63f1aa3300a02897752b070c2b`:

- Published optimized X35 product `eb200f138079ed132900d3d88c0884c88f887fc0`,
  full tree `ab0300e894cd0b7d6f3a1dd21dc3c367a97703e7`.
- X40 additive qualification `1ff7e316650b58575ec5a953b9366e63f4e57338`,
  full tree `d4a8c852b256ddbb6171db8d0ef3d048bec84d3b`.

The exact product adds just three files beyond that common base: its X35
build workflow, `frame-pacing-product-x35/build-product-x35.py` and
`verify-build-x35.py`. X40 adds independent files only, no overlap. The
tool creates a disposable clone, constructs the exact additive union in
its private index, and independently checks the tree diff **in both
directions**. The resulting union tree is
`5b086fb0abf8d90690711e18f4ec72914827dcf0`. It never commits or overlays
these files into the caller's repository.

## Exact product preserved

The original product's actual verification runner uses the X35 pacing
graph and only substitutes its final build owner and CLI argument gate.
We execute the same canonical generator for the graph-only path, including
the real X34 populated Stage, owned Ashley source, unified Canyon and City,
and X35 frame-pacing overlays. The tool observes the actual last Swift
parse call and its exact flag list, not a second hand-maintained source
list. It repeats that graph on the exact union. All **152** ordered Swift
inputs, file bytes and all **10** flags are equal, including the sole
`UnifiedNativeModeApplication.swift` entrypoint, both mode controllers,
Downhill source/loader, stage adapter and X35 pacing diagnostics.

The pinned packaging projection still uses app version **0.1.4 (35)**,
`io.github.triple6xseven.highway.nativeprototype`, the existing
`HighwayNative` executable, original icon asset bytes and X35 native
preview name. The exact existing legacy resource archive, six legacy
resource names, CityPopulation resource, ten Canyon root resources and
ten named Metal libraries are verified and recorded. The three
product-only files are pinned bytewise; original app/renderer/physics and
build-resource source paths are unchanged by the tree join. This is a
source/packaging projection proof, **not** a newly built binary or app
bundle comparison.

## Candidate, no activation

The separately captured **159-source** candidate is the actual existing
X37 source-only graph with the isolated X38 read-only contact halo. It
replaces exactly five Swift owners:

- `CityTileArchive.swift`
- `CityVehicleSession.swift` (explicit **reject** of expanded scope)
- `CityCheckpoint.swift`
- `CityTrafficResponse.swift`
- `CityVehicleTyres.swift` (exact X37 Node24 relaxation)

It adds seven exact owners: `CityTrafficOnlyTerrain`, `CityHeliosAdmission`,
`CityHeliosFacadeSupplement`, `CityHeliosFacadeHostPlan`,
`Node24RelaxationExp`, `CityHeliosControlledSourceView`,
`CityHeliosContactHalo`. No original owner disappears. No duplicate
source path/basename, cross-file non-private top-level nominal collision,
second app entrypoint or changed feature flag is admitted. Linux actually
parses the exact inputs with all ten flags; the actual iPhoneOS SDK
typecheck below is the authoritative Swift compiler redeclaration and
type-system gate, not inferred from lexical parsing.

The populated Stage itself remains byte-identical:
`e6987b3663649f3bb21df53525ebb2a25cf199f184b6d3630aecfcab9e89efa7`
(135,071 bytes). In particular, do not apply the X38 **plain host**
Stage replay overlay to this populated Stage: that would drop generated
visual transaction/ownership extensions. The new stage/session capability
must be a separate explicit opt-in overlay of this exact generated source
after its own tests. The full-effects expanded session and GreenStart
probes, typed supplemental physical/traffic/contact/facade resource
bindings, and the renderer opening/camera/material receipt must be joined
by their respective owners; do not make a new controller or turn a
test-only resource into an implicit gameplay capability. Preserve the
old default product's exact behavior while the separate new gate matures.

The X40 wet raster and earlier wet probe harness are separate test-only
qualification lanes; no new wet shader implementation is needed or linked
here. Their evidence does not grant live material authority. No expanded
resources, visuals or new start have been installed in the native product.

## Reproduce

From a checkout containing this tool and both complete pinned Git commit
objects (including the old Ashley owner's commit used by the exact
generator), with Python and Swift:

```bash
q=native/ios/city-lab/app/x41-product-graph
python3 "$q/join-product-graph.py" --output /absolute/fresh/graph
python3 "$q/verify-negative.py" /absolute/fresh/graph
```

The generated directories `baseline/`, `union-preserved/`, `candidate/`
contain exactly the captured named Swift files. They are not app targets.
The committed `ExpectedGraph.v1.json` pins the ordered file sizes/SHA-256,
flags, product and union identities. Canonical sorted compact JSON + LF
SHA-256:
`9014d8f2ed876ba5171442bc3fe9c66d78aec22caa7c59dc407f4fa7056a39a2`.
A valid fresh result matches this receipt exactly.

To run the **actual Apple iPhoneOS SDK** typecheck (Xcode 26.6 build
17F113, iPhoneOS SDK 26.5, arm64-apple-ios16.0):

```bash
# Regenerate from the two exact Git source lineages:
python3 "$q/join-product-graph.py" --output /absolute/fresh/apple-graph --apple-sdk
# Or independently verify and typecheck the exact captured source graph
# transferred from Linux (no Node/Swift source generation necessary):
python3 "$q/join-product-graph.py" --verify-existing --output /absolute/transferred/graph --apple-sdk
```

This typechecks **both** the original and nonactivation candidate graphs
against the real SDK, using exactly the original flag/target switches.
It does not invoke the product builder or compile/render the Metal
libraries. The current X41 Linux run verified all three graph captures,
including original graph equality and receipt; changed Swift bytes,
duplicate/extra owner and changed bundle receipt were rejected before
qualification. A second fresh Linux run reproduced the same digest.
No Apple result is claimed by this local proof.
