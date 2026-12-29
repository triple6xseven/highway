# Exact original X31 iPhoneOS offscreen proof fixture

The input transport is the exact X30 source-side offscreen fixture, **not an
IPA, app product, source GPU oracle or device result**. Reviewed public
X30 commit `5d41369275626990abbf399d1ba007d9dbe117d7`, tree
`88faaf8dede27e13b230ab3d91099f5150956c21`.

The transport `Highway-X30-exact-offscreen-device-fixture.tar.gz` is
2,404,006 bytes, SHA-256
`e322cd058eba99da77efa2544ba5ca86b6b200b4bc2af0525072359c23895725`.
Its 32 exact original regular members total 11,277,206 bytes. Tracked
`fixture-manifest.json` is the unchanged 6,032-byte source receipt
(SHA-256 `f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405`).
It intentionally says host-only/no GPU/app/IPA; do not rewrite it with
new claims. The exact original perspective witness is 38,654 bytes,
SHA-256 `a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257`.

## Build-time staging

From repository root, with the original sealed transport available and
a fresh target directory:

```sh
f=native/ios/city-lab/device-metal-x31/fixture
python3 "$f/stage_device_fixture.py" stage /path/to/Highway-X30-exact-offscreen-device-fixture.tar.gz /path/to/target/Generated
python3 "$f/stage_device_fixture.py" verify /path/to/target/Generated
```

The staged folder is `Generated/` with four direct entries:

* `CityComposedVisualAssetsV1/` (28 original files; includes exact
  original LICENSE and V8-LICENSE.txt notices and all material owner files).
* `CityPracticeAdvancedAssetsV1/` (the two separately sealed physical
  resources, not substituted with visual context).
* `perspective.json`, the exact source numerical fixture.
* `fixture-manifest.json`, the original unchanged receipt.

The stage command checks the exact transport before parsing tar headers,
accepts only the exact 32 known regular-file members, writes to a new
temporary confined root, then checks every byte and path again before
publishing. No path supplied by a tar member is used unless it is an
exact fixed receipt key. No symlink/special file, unknown leaf,
missing or duplicate member, partial or altered bytes, or overwrite
is accepted. No unpacking, network operation or generated resource
mutation is needed at runtime.

Xcode must preserve `Generated` as a folder reference. The three
authentic compiled Metal libraries are separate build outputs in the
flat app resource root, not part of the original source fixture. After
building the actual iPhoneOS product, verify its actual packaged bytes
(and repeat this after staging the app for IPA packaging if used):

```sh
python3 "$f/stage_device_fixture.py" verify-app /path/to/ActualProduct.app
```

This checks all 32 actual packaged resource members, rejects unexpected
Generated contents or missing directories, and rejects fixture copies
flattened into the flat app root. App executable, display icon, bundle
identity, Metal libraries, signing and real GPU outcome require their
independent build/device gates. Synthetic .app layout tests are not
actual Apple SDK proof.

## Swift admission

`CityX31DeviceFixture.load(in: Bundle.main)` reads
`Bundle.resourceURL/Generated`; `load(root:)` takes the explicit equivalent
directory for host tests. It checks the exact outer inventory and seals
the original manifest and perspective bytes using bounded ordinary-file
reads from the opened directory. It then uses the existing independently
sealed `CityComposedVisualResources`, `CityPracticeResourceBundle` and
`CityPracticeAdvancedResourcesV1` owners. The logical legacy data retained
by the proof setup is snapped and sealed. Its two GLSL byte values are
shared with the immutable composed terrain owner. The five large
material fields are not loaded a second time. No resource path is used
for per-frame hashing, no new physical owner range admitted, no frame
authority is created by reading these bytes.

The return value exposes `root`, `visual`, `legacy`, `advanced`,
and exact `perspective: Data`. The real proof runner is responsible for
decoding the exact source numerical witness, creating and validating
the physical/render owners and accepting only completed actual Metal
proof. A loaded fixture alone is not a displayed frame or playable game.

## Verification

```sh
python3 -B "$f/test_stage_device_fixture.py" /path/to/Highway-X30-exact-offscreen-device-fixture.tar.gz
python3 "$f/verify_fixture_host.py" /path/to/target/Generated
```

Set `SWIFTC` if needed. The source gate includes the actual already reviewed
X30 owner compiler list, excluding its standalone test main. Linux
Swift 6.4.4 preliminary host admission: 12 real negative controls.
Two independently staged fixtures byte-identical across 32 files;
15 staging/resource-layout negative controls including unsafe archive
members, corrupt/missing/extra package files and no overwrite. The
archive-member parser is independently exercised with intentionally wrong
transport bytes because the real CLI first rejects the transport seal.
There is also a compiled faulty consumer removing perspective source
authentication, which must fail the intended assertion rather than
compilation or setup. These host checks do not certify GPU, an iPhoneOS
product or an actual handset.
