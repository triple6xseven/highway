# X31 iPhone-only offscreen source composition proof

One-shot native qualification entry for the separate **Highway City Metal
Proof** app. It does not activate City, modify the actual game, render a
drawable, sign/install, read personal records, send telemetry, or report
FPS. The separate live-stage owner remains outside this directory.

Base: corrected public X30 `5d41369275626990abbf399d1ba007d9dbe117d7`,
tree `88faaf8dede27e13b230ab3d91099f5150956c21`. The existing Mac X30
qualification source and all production code remain unchanged.

## App entry

```swift
let result = try CityX31DeviceProofRunner.run(bundle: .main) { phase in
    // update local qualification status
}
```

The `@MainActor` entry runs synchronously only when explicitly selected in
the proof app; the real Metal command buffer readback waits for terminal
execution, not live frame pacing. It never accepts a caller's GPU, queue,
texture, appearance state, unverified fixture, or "pretend hardware" flag.
The compile-time physical iOS target check refuses non-iOS, the Simulator
and Mac Catalyst before loading any asset. On physical builds the actual
`MTLCreateSystemDefaultDevice()`, iPhone idiom, OS not running on Mac,
Apple GPU family, default queue identity, and no known software/virtual
device name are required. No substitute device or mock encoder can pass.
These are practical device execution gates, not external hardware
attestation.

The actual independent fixture owner, `CityX31DeviceFixture.load(in:)`,
authenticates the exact 32 packaged source leaves retained at
`Bundle.resourceURL/Generated`. The separate verified build supplies
`Terrain.metallib`, `Traffic.metallib`, `Street.metallib` at resource
root. The runner opens only these three regular files, checks expected
library functions/default-device identity and records their actual SHA-256
hashes, using the existing immutable resource owners; it does not regenerate
source assets on-device. Pinned original fixture archive SHA is
`e322cd058eba99da77efa2544ba5ca86b6b200b4bc2af0525072359c23895725`.
Manifest SHA is `f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405`.
Perspective fixture SHA is
`a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257`.

## Actual source and iPhone proof

- Exact X30 original perspective at orbital tick 0, controlled 75° at
  852×393, eye [0,140,127], reach 400. Same actual single logical source
  owner, 32 original terrain instances, 49 moving candidates and seven
  actual vehicle pose matrices (5 sedans/2 trucks), 132 original scoped
  street rows and 40 glow candidates. All source bin indices, pose words,
  row palette/event words and model batch identities match the exact
  source fixture. Appearance is an opaque controlled currentness token,
  not a rendered player vehicle or Ashley asset replacement.
- Actual X30 `encode` → `readback` through the private-ticket coordinator,
  exact draw counts **3 terrain + 2 moving traffic + 15 street opaque +
  1 glow**, nonclear pixels with >1000 coverage and >100 distinct colors.
  Independent genuine Metal terrain-only readback must differ in >20
  actual visible pixel locations (including alpha comparisons). This uses
  the same source camera, exact resource/clip and fixed material. It is
  not source pixel parity for a complete City scene.
- Actual independent same-numerics foreign owner rejected while both
  look/clock snapshots remain current. A genuine same-clock old encoded
  ticket and old frame must be rejected when B supersedes A. Wrong depth
  size rejected before a new frame. Previously accepted GPU target must
  be byte-unchanged after all these denials; fresh identical view redraw
  must match every raw pixel byte. Both actual logical owners retire
  before a passing result is returned.
- Report emits only **after all** actual GPU/negative checks. Local
  `city-x31-device-metal-proof-v1` JSON records source/fixture/library
  identities, phone GPU family/device name and iOS version (no phone
  serial/name, Apple ID, IDFV, app paths or remote data), actual draw
  counts, exact BGRA SHA-256, covered/color/nonterrain measurements,
  completed milestones and per-phase/total monotonic **qualification**
  seconds, not FPS. `actualGPUReadback:true`, `presentationVerified:false`,
  `fpsMeasured:false`. The result holds raw 852×393 BGRA bytes including
  transparent alpha; UI may explicitly composite a local preview but
  must preserve raw pixels/digest. No passing result, image or simulated
  receipt exists on an unsupported platform or after any failure.
- Errors use a bounded static `phase` and `code` plus completed phase names
  and elapsed seconds; do not export underlying OS error text or paths.
  The UI retains a previous verified result only as a clearly labeled
  previous run. A failed new run is never a success.

## Portable qualification

```sh
python3 native/ios/city-lab/device-metal-x31/proof/tests/verify-proof.py /path/to/Generated
```

In separate owner worktrees `X31_FIXTURE_SOURCE` may point to the exact
read-only fixture owner source. The policy test links the actual public
runner and demonstrates its unsupported platform path returns a typed
failure before any source/Metal admission. The synthetic policy and pixel
tests reject 30 invalid capability/image/currentness-ledger combinations.
Actual source test builds 76 Swift files (one main), authenticates the
staged X31 fixture, compares every original X30 source row, and rejects
a real same-tick foreign frame, stale A→B frame, and one-bit perspective
corruption. Linux Swift 6.4.4 passed this host gate, and the actual
physical-iOS compiler branch syntax was parsed. Host checks never claim
Apple SDK or GPU execution. Only a genuinely successful device run of
this separate app can produce its iPhone Metal proof report.
