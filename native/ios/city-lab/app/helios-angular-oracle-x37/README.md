# X37 — exact variable tyre relaxation, not a physics retune

**Candidate/source-only** on X36 `5949b497150744f58ff71033400dc6f8fc0ed178`.
No existing owner/app source is edited; the new files create disposable
host overlays. No Apple SDK, GPU, iPhone, expanded City activation or
IPA proof. Preserve X36’s independent physical, visual, renderer and
streaming gates.

## First divergent operation (actual original route 151)

Reproduced original City seed 668 / stock ZXC31 / Sport / clear / explicit
travel (-236,-60,0), 240 steps at 120 Hz, .55 throttle, all original effects
enabled. Source original `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(`b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Disposable source observers
record actual inputs after the untouched expression runs in original
`src/physics/tires.js` and `vehicle.js`; native observers record the same
stages. Source capture reproduces the independent X36 checkpoint exactly.
The source corpus is 2,634 paired records / 26,358 binary64 fields;
SHA-256 `de582b1469490449a99a32ae3055fd97b73e8b444317b569a760ad5a1cf85a8b`.

Before the first divergence, **all** traced words agree. At tick 111,
rear-axle variable flex relaxation exponent = -0.1399354155254065
(the same input word). Original V8 exp and native libc exp differ.
The causal trace (hexadecimal IEEE-754 words):

| Actual stage | Original Node x64 | Baseline Swift |
|---|---|---|
| exp | 3febd23e1d61c2e8 | 3febd23e1d61c2e7 |
| k = 1-exp | 3fc0b7078a78f460 | 3fc0b7078a78f464 |
| rear response (flex) | 3c5808cba9d4a71a | 3c5808cba9d4a71c |
| rear lateral Fy | bd6b950edd3d72aa | bd6b950edd3d72ad |
| yaw moment | 3d6ff8d158cafa69 | 3d6ff8d158cafa6d |
| resulting yawRate | bc64bd937988d41e | bc64bd937988d41d |

Both Swift optimization levels `-Onone` and `-O` give the **same**
baseline raw trace: 4,351 propagated nonzero word discrepancies,
zero sign discrepancies, and the same strict checkpoint failure:
tick240 stored angle Swift `bc6eda6f3ae1e8aa`, original/raw JSON decode
`bc6eda6f3ae1e8ac`. Thus this is a copied source math implementation
difference, not a new physics coefficient, floating point decode,
optimizer ordering issue, or terrain mismatch.

## Minimal candidate

Only the existing variable lateral relaxation in
`world/vehicle-tyres/CityVehicleTyres.swift` is replaced in a hash-pinned
disposable overlay. Original function remains the source:

    let exponent = -dt*max(11,abs(u))/length
    let relaxation = trig == .node24LinuxX64 ? Node24RelaxationExp.evaluate(exponent) : exp(exponent)
    let k=1-relaxation,stored=m.flex

All source force/coefficient/order/tolerance/owner and platform behavior
stay unchanged. Existing zero-lateral branch still does not call exp.
No recorded source value drives a native tick. No replay lookup table.

`Node24RelaxationExp.swift` adapts only the finite nonpositive normal-range
subset of original Node v24.24.0 V8 `base::ieee754::exp`. Official
[upstream source](https://github.com/nodejs/node/blob/v24.24.0/deps/v8/src/base/ieee754.cc),
downloaded SHA-256 `1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2`
matches the existing V8 trig source and license pin byte-for-byte.
License notice retained in helper; retain the existing
`core/physics/math/V8-LICENSE.txt` in downstream source and binaries.
Allowed domain [-64,0] covers the already validated stock City input
envelope: |signed u,w|≤500, |yawRate|≤100, wheelbase 2.705, shortest
possible length >.3082, dt=1/120; even deliberately loose projected
|u|≤1271 gives |exponent|<35. Invalid input returns NaN (the existing
force candidate rejects nonfinite state before publishing). The helper
is not a general-purpose exp, not Darwin math, and does not change
previous shared Canyon/Pass functions.

## Evidence (Linux Swift 6.4.4; pinned Node 24.24/V8 x64)

- `verify-exp.sh` tests 104,313 distinct V8 input words and both output
  **exp and subtraction** bit patterns, including 474 actual route calls
  (unique argument compression), uniform random, exponent, range
  reduction, exact high-word branch, signed zero, very small and bound
  cases. SHA-256
  `1b3728bda86b516bdd5045c1e8a50c81fec0f27b7f6f107cd1055e2f0beddcf1`.
  Both -Onone and -O exact, 7 invalid inputs refused. Original libc
  negative control differs in 10,045 unique cases (42 actual unique
  route arguments).
- Diagnostic candidate compare both levels: **zero difference across
  all 26,358 observed binary64 words**. The pre-change libc candidate
  is explicitly red at the exact original frontier; no tolerance changed.
- Instrumented AND uninstrumented full seven-route native session replay
  (both -Onone and -O): **1,680/1,680** original uninterrupted ticks,
  including 151 strict stored checkpoint bit equality at tick240.
  177,763 original numeric comparisons / 177,115 exact; maximum pose
  5.551115123125783e-17, tyre 4.163336342344337e-17, floor, controls,
  forces, wall and traffic 0. 1,077,993 exact traffic ledger words.
  This satisfies the unchanged repository comparator, not a claim that
  every untraced state word is bit-identical.
- Existing unchanged old-scope source oracle/assertion harness, optimized
  -O, passes all eight mode suites. Their feedback tick counts count
  each suite separately (overlapping fixtures are not unique road miles):
  legacy 2,437; tower 3,484; street 8,662; west 4,840; traffic 4,761;
  GreenStart 6,484; checkpoint 6,979; Recover 9,686; total 47,333.
  The original Recover suite retains 13 genuine source travel+Recover
  transitions, exact histories and patch/clock/warp, 6,217,470 exact
  traffic ledger words. Original atomicity, missing-neighbor, foreign,
  stale, duplicate, paused and protected-impact controls remain green.

## Reproduce

From this directory with the source commit available and swiftc on PATH:
- `./verify-exp.sh` independently regenerates the source/math corpus.
- `./verify-angular.sh NEW_DIR REGISTRY_JSON` reproduces the old strict
  failure and checks its exact trace in both optimization levels. The
  wrapper's success denotes reproduction of the known failure.
- `./verify-angular.sh --candidate NEW_DIR REGISTRY_JSON` checks the
  entire instrumented replay and exact trace.
- `./verify-angular.sh --candidate --bare NEW_DIR REGISTRY_JSON`
  qualifies the uninstrumented real owner graph using the untouched
  X36 strict full source comparator.
- `./verify-legacy-routes.sh NEW_DIR TERRAIN_WEST_JSON REGISTRY_JSON`
  runs all eight old modes, optionally give a subset after those arguments.
  Both input files must be original sealed native resources; no user data.
  Output directories must not exist; keep generated traces out of app
  packages. Both native and JS test states derive from immutable source
  data rather than recording one implementation and feeding it to the other.

The next integrator step is to re-run at the exact prospective graph
and qualify Apple SDK/optimized source plus actual Metal and iPhone
drives after the visual/camera/streaming gates. This helper closes
one measured rounding seam, not those distinct world boundaries.
