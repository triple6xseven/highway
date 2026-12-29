# X32 actual original advanced grounded pose and Chase source witness

This is an isolated source-side numerical qualification, not an installed
game, WebGL/mobile runtime, rendered/presented Metal image, or physically
extended City renderer.

Base `6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c`; original source
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Linux x64, canonical
Node 24.24.0, V8 13.6.233.17-node.66, original locked Three r187.

## Actual data and execution

* Read the prior exact original `oracle-recover.json` (66,157,197
  bytes, SHA-256 `02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`).
  The previous canonical generator's actual City setup/starts and full
  snapshot functions are used verbatim. Replay **actual original
  City.step** using only the recorded raw commands at 120 Hz, not
  serialized intermediate states. A separate actual source twin follows
  raw commands. Compare every full projected source snapshot with its
  canonical original receipt (JSON numbers with explicit original
  signed-zero flags where applicable).
* Execute original `recovery.selection` and `performRecover` on
  both real source games. Compare complete before/after original
  source snapshots, action/selection receipt and original warp change.
  Neither selected target nor source pose is injected into native
  inputs. Initial recovery-query receipts are also checked, including
  source queries outside the allowed physical terrain. The four blocked
  canonical inputs are attempted on the source, then recorded explicitly
  as unsupported. They supply no authorized pose/camera/terrain output.
* For grounded stock ZXC Mobile, execute the original
  `SteeringPose.update`, hero spring/drive transforms, `cityBodyPitch`,
  `chassisPose` and Three world matrices, including the original six
  stock mesh transforms relative to neutral local bake. Actual source
  City player and game are the inputs. Verify no source simulation
  state change when presenting that sample.
* The original concrete view/warp reset, bearing smoothing and exterior
  camera block are extracted from the pinned `src/city/view.js` and
  executed with the actual game state. Use actual `boomLength`,
  original global elevation, source mount/chase and projection helpers
  and genuine Three view/projection matrices/frustum. Explicitly
  choose the reduced-motion, fixed Eco, regular lens, exterior
  Chase lane. Renderer-only reflection release is inert in this
  CPU proof; no shader, audio, browser or UI execution. No arbitrary
  synthetic pan, orbit, bird's-eye pose or replaced camera math.
* The entire original periodic 720 × 720 Float32 height lattice
  matches the exact sealed X28 `HeightField.r32f` (2,073,600 bytes,
  SHA-256 `d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090`).
  At each actual camera frame, call the original `surfaceTiles`
  with real Three frustum and original `Visibility.update` (Eco
  reach 305.76 m). Require identical original optimized and direct
  Three-frustum fallback ordered rows, not a local approximated
  terrain limit.

## Row schema and sample sequence

Original 120 Hz trace advances independently from presentation.
Per trace, capture initial tick 0, then sample at tick increments
`1,3,2,5,4,6` repeating; capture the final tick, repeated zero-dt
samples at divisible-by-11 scheduled frames, and explicit source
before/after Recover at their genuine same ticks. After a successful
warp, the original source reset changes the rack/time/base; even
two consecutive tick-0 Recover operations are distinct. A before
Recover sample is preserved even if another sample shares its tick.
The presentation dt is the actual elapsed chosen sample ticks / 120,
capped at original 0.1. This is a controlled sampling schedule,
not measured browser FPS. Vary actual original aspect between
896×414 and 414×896 using the deterministic 17/29 window; no
unsupported lens or cinematic mode.

The resulting JSON contains exact source identity, profile, source
file digests, original canonical witness/height digests, and
`traces: [{name, start, rows: [...]}]`. Supported rows contain:

* `tick, warp, time, phase, actionIndex, dt, reset, width, height,
  supported, reason, state`.
  Phase is initial, step, repeat, beforeRecover/afterRecover, or
  blocked. Repeated same-tick action indexes are explicit. A terminal
  blocked row has only physical attempted-source command/status and no
  admitted matrices.
* `pose`: direction, bearing, base, frontSpin, rearSpin, rack,
  braking, and six column-major Double matrices (root, sprung body,
  four unsprung wheels).
* `camera`: actual permitted status/reason, world eye and target,
  original view, Metal-depth-remapped projection/clip and exact GL
  projection/clip, six WebGL Three frustum planes, boom/fov, actual
  requested/allowed boom rays (midpoint tile, ordered original nearby
  static serials), and true floor query coordinate/height.
* `terrain`: actual reach and eight ordered source bins. Each row is
  `[patchID, physicalOwnerID, xFloat32Bits, zFloat32Bits]`.

The physically supported camera solid scope in this corpus remains
the six separately qualified tiles 169,170,171,187,188,189 and ordinary
qualified source shapes. Every actual sampled camera query remained
inside that scope; this is **not** an outside-camera-solid negative
coverage claim. The actual original terrain selection is full periodic
context, independent of physical limits. No native frame, unavailable
scope, full City art, flight, ridge, unsupported rounded wall or line
lock is qualified here.

## Reproduce

From repository root, exact original Git objects and locked Three
dependency available (set HIGHWAY_NODE_MODULES as appropriate):

```sh
lab=native/ios/city-lab
q="$lab/frame/advanced-original-source-x32"
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-recover.json --recover
# Obtain the exact already reviewed X28 HeightField.r32f from its canonical
# visual-context producer or authenticated existing source resource.
python3 "$q/verify-advanced-source.py" /tmp/oracle-recover.json /path/to/HeightField.r32f /tmp/advanced-source.json
```

Actual Linux source proof: **9,686** committed original ticks,
**13** original Recover transitions, **3,080** displayed-input
samples (not actual presented frames), 31 reset, 293 zero-dt, 203
resizes, 378 west-owner samples, 226 reverse and 2,471 unequal axle
spin samples. Four terminal attempted unsupported inputs; one actual
negative-zero recovery. Two source camera occlusions. Original
ordered terrain **88,955** row occurrences, all eight bins, 153
unique patches and 56,181 occurrences outside six physical tiles.

The stable output is 14,876,247 bytes with SHA-256
`af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`,
sealed by `ExpectedAdvancedSource.json`. Two independent generations
produce byte-identical data. Two actual source-view mutations (drop
warp rack reset, alter source stock Chase length) finish the same
source simulation with same ticks/cuts but change actual recorded
matrices and fail the exact witness seal. Source mutation means the
disposable display extraction code only, never production sources.
The generated large numerical witness is not committed; the pinned
script/manifest allows independent exact qualification by native owners.
