# Pinned V8 angle compatibility proposal (development only)

**Not linked into any solver, app, replay, renderer, workflow or IPA.** This
isolated proposal investigates one known source/native binary64 precision
seam. It does not change physics, widen a tolerance, replace other math
functions, or assert whole-ride parity. The native cumulative qualification
must be run and judged separately by the ride integrator.

## Why the first divergence matters

The Mac precision witness (arm64 macos-15, `swiftc -O -swift-version 5`,
Node 24.24.0, original Kaido Pro rail-scrapes command index 133) had exactly
the same incoming road velocity doubles in JS and Swift:

| Value | Double decimal | IEEE binary64 bits |
| --- | ---: | --- |
| `v` / x | 6.5682170664869215 | `401a45dab1d65c8e` |
| `vx` / y | 0.0025638304755009663 | `3f6500be016eb68c` |
| original V8 `Math.atan2(y,x)` | 0.00039033885746106624 | `3f3994cca08d1e21` |
| native platform `atan2(y,x)` | 0.0003903388574610662 | `3f3994cca08d1e20` |

The native result is the *more accurately rounded mathematical angle* here;
this is not evidence that Darwin/libm is broken. The 1-ULP difference comes
from the pinned V8 implementation using a separately rounded division and
its own atan polynomial. The existing original-V8 deterministic cumulative
solver gate observes the small early difference and later amplified
torque. JavaScript specifies implementation-approximated transcendental
values, not cross-engine bit identity. Reproducing this particular reference
is a compatibility choice, not a proof of every Safari/WebKit or future
V8 result. Do not silently change the Web build or oracle to fit the native
platform, or claim that a single angle fix resolves the cumulative drift.

## Exact upstream algorithm and licence

Node 24.24.0, V8 `13.6.233.17-node.66`, observed in the Linux source oracle
and the Mac diagnostic. Upstream pinned primary source:

- [deps/v8/src/base/ieee754.cc](https://raw.githubusercontent.com/nodejs/node/v24.24.0/deps/v8/src/base/ieee754.cc), SHA-256 `1bf999809d4c4c1d31ad5ff3578d32614796f159e08b9e7782560d017721a0c2`.
- [deps/v8/src/builtins/math.tq](https://raw.githubusercontent.com/nodejs/node/v24.24.0/deps/v8/src/builtins/math.tq), SHA-256 `a877efef0ff786b2eee1cae2b768f767ef84ffe3ccbdc8ad1d49a12e1a5ecb0c` (Math.atan/atan2 convert to Float64Atan/Atan2).
- [deps/v8/src/codegen/external-reference.cc](https://raw.githubusercontent.com/nodejs/node/v24.24.0/deps/v8/src/codegen/external-reference.cc), SHA-256 `5e348eeb58dd9140b38737627c22803ab587dea71c35e9e89933384302bbb2ed` (external references point to ieee754::atan/atan2).
- [deps/v8/src/compiler/machine-operator-reducer.cc](https://raw.githubusercontent.com/nodejs/node/v24.24.0/deps/v8/src/compiler/machine-operator-reducer.cc), SHA-256 `a5d694399c916275446c00b7bf78df7d4e3f05eefe8b718a7010e08ab766718e` (constant reduction uses the same ieee754 functions).

`PinnedV8Angles.swift` is a narrow Swift adaptation of the upstream fdlibm
atan and atan2. It preserves the binary64 constant words, high-word
reduction boundaries, split odd/even polynomial evaluation, low pi part,
quadrant and ratio thresholds, signed zeros and infinity behaviour. The
separate operation grouping is intentional; a fused multiply-add, native
`atan` substitution, fit/correction factor, or plain `atan(y/x)` is not the
same calculation. Floating-point flag side effects and NaN payload bits
are not JavaScript Number semantics and are not promised; NaN classification
and all non-NaN bits (including signed zero) are checked. Normal
round-to-nearest binary64 operations are assumed. No gameplay call is
changed by placing this file in the repo.

The original Sun fdlibm permission/notice and V8 modified-source copyright
are retained in `PinnedV8Angles.swift`. The full pinned upstream V8 licence
is included as `V8-LICENSE` (SHA-256 `6ab33af8774a0f396ee3aeeb761e3229057682d6f9fa7f572e390c2cb3a6e509`).
If an integrator later links/distributes the module, retain these notices
and reproduce the required BSD licence in binary distribution materials.
No external dependency, network fetch or licence change is required by the
normal test script.

## Actual original call-site audit

The 7,005 original commands from `verify-ride.sh` drive both cars / all six
stock handling traces, the two real reverse interruptions and the real
ZXC departure. An instrumented original JS instance records the actual
`Math.atan2` and `Math.atan` operands/results/site. Its unmodified original
twin executes every same command and is deep-equal in complete player,
pass, outer physical, score and judge fields after every command. This is
not a fabricated input distribution or a replacement solver. The trace
includes the original's final unsupported boundary ticks, which the
native grounded ride itself must still refuse atomically.

| Existing native physical call | Original source | Actual source calls | Linux system angle bit differences | Linux `atan(y/x)` shortcut differences |
| --- | --- | ---: | ---: | ---: |
| `integration/PassMotion.swift:184` heading | `physics/vehicle.js:182` | 6,200 | 938 | 107 |
| `tires/PassTires.swift:154` slip angle | `physics/tires.js:30` | 8,578 | 1,956 | 185 |
| `tires/PassTires.swift:189` unary shape angle | `physics/tires.js:94` | 8,578 | 368 | 368 (same unary op) |
| `assists/PassAssists.swift:135` rack flow | `physics/assists.js:107` | 960 | 222 | 7 |
| `assists/PassAssists.swift:193` drift flow | `physics/assists.js:71` | 2,005 | 270 | 14 |
| `rail/CanyonRailContact.swift:175` rail heading | `physics/collision.js:123` | 992 | 197 | 205 |
| `rail/CanyonRailContact.swift:176` rail slip | `physics/collision.js:124` | 992 | 175 | 326 |
| `suspension/PassSuspension.swift:262` air path | `physics/suspension.js:56` | 1 (unsupported source flight tick) | 0 | 0 |
| `session/GroundedPassSession.swift:120` initial heading | `physics/vehicle.js:21` | 0 in original trace | — | — |
| `rail/CanyonRailContact.swift:203` explicit settle | `physics/collision.js:4` | 0 in current original trace | — | — |

Other observed original angles (drift angular proof, scoring, and two
flight-entry unary calls) make 13 source sites in all. They do not imply
that those game modes/records should be ported or enabled. The native
reference replay's wrapped visual yaw and later frame-render projection
are **not** solver-state sites and must not be changed merely to fit a
physical reference. Also note that a rail slip input uses sin/cos: exact
atan2 alone cannot remove differences already introduced into those inputs.
Other transcendental/sqrt/hypot and operation-order seams may remain.

## Source evidence and reproducible native gate

```sh
# Requires exact Node v24.24.0 (V8 13.6.233.17-node.66).
# Stage actual V8 vectors from immutable original source:
node native/ios/core/physics/ride/tests/generate-ride-oracle.mjs --check /tmp/ride.json
node native/ios/core/physics/math/tests/generate-angles.mjs /tmp/ride.json /tmp/angles.tsv
# Optional independent extraction/baseline, using a local copy of the
# exact public upstream ieee754.cc whose SHA-256 is checked:
python3 native/ios/core/physics/math/tests/probe-extracted-cpp.py ieee754.cc /tmp/angles.tsv
# Actual Swift bit-for-bit host gate; includes original source generation:
sh native/ios/core/physics/math/tests/verify-angles.sh
```

The generated vector file is ephemeral (not bundled or committed). It
pins original gameplay source `2bb35b1ea71b80acae63d5effbf8e616adc08274`
and exact `src` tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`.
338,234 V8 values cover 35,176 actual source angle calls, exact cmd133,
all four quadrants, signed zeros, infinities, NaN classification, subnormals,
maximum exponents, binary64 neighbours of the six atan reduction thresholds,
ratio high-word threshold neighbours across scale/sign, 100,000 random raw
bit pairs and unary values, and 100,000 moderate-magnitude random pairs.

Linux evidence: the exact original V8 C++ function bodies were extracted
from the hash-verified public file, compiled with `-O2 -ffp-contract=off
-fno-fast-math`, and compared without tolerance to all 338,234 actual V8
results. There were **zero** mismatches. Host Linux libm `atan/atan2`
differed at 24,281 values. Substituting plain host `atan(y/x)` (and host
atan for unary) differed at 106,184 values. Those are measured Linux
libm baselines, not Darwin counts. This includes 107 differences at the
actual source `vehicle.js:182` site even using the ratio shortcut; the
one matching command133 shortcut is not a valid general fix. The generated
TSV SHA-256 is `f400f695e579fdfc23e7bd4a9ce63d47b0c008677916a8980956d8f806fc691f`.

The actual Swift host checks require **all** bit results, NaN classes and
source counts to match, separately report platform libm and ratio baseline
differences, and verify the exact command133 witness. The first actual Mac
arm64 optimized run (workflow `52207849291`, job `161444434818`, checkout
`80aa7986a1cc6ef0c9c0030336f7a39ba16864c7`) compiled and generated the exact
338,234-row/35,176-source-call coverage, but **failed with 231 bit
mismatches**. An uncaught Swift top-level error discarded its stdout pipe
buffer, so the exact mismatch rows/class/site distribution were not
available in the log. This is a real native negative result; the module
is unqualified. Swift/Xcode remain unavailable on the Linux development
host. No native coupled trajectory, app activation or device evidence is
established by this patch.

### Failure localization (diagnostic-only, no math change)

- A separate operation-order transcription of the Swift module using
  binary64 Python and the *actual constants parsed from the Swift file*
  matches all 338,234 Linux V8 rows. That rules out a straightforward
  arithmetic/constant transcription mismatch in this model, not an actual
  Swift/ARM compiler issue. The exact upstream C++ with forced GCC
  `-ffp-contract=fast -mfma` instead of `-ffp-contract=off` differs at 115
  rows (including 73 moderate pairs), demonstrating that contraction can
  create this class of error. **It does not identify the Mac cause**; its
  mismatch count differs and its compiler/architecture is different.
- The generator now reports a stable fixed-synthetic diagnostic separately
  from actual source trajectories. Linux x64 had 303,058 synthetic rows,
  302,735 with finite operands. SHA-256 of those finite inputs
  `4e91d134d732dfef888b85f398ce2a3e5856aab24f25e576c459c2d7a2f9124e`
  and finite-operand result rows
  `88e05d960b9ada430e8a3f5226669622ffa97f8c8dd1fa55bc17bf0376633aeb`.
  The diagnostic also prints three exact known contraction-sensitive input
  pairs and the actual V8 bits, alongside the strict/contracted Linux
  source results. Equal finite inputs but different actual result digest
  would show that the V8 oracle itself has architecture-specific angle
  results (not just changed source trajectory inputs/NaN payloads).
  The normal TSV header/rows/expected results are unchanged.
- Every mismatch site's first witness and the first 16 mismatches overall
  are written directly to stderr via `FileHandle`, with exact a/b/expected,
  candidate, platform, ratio, unary-kernel and reduction operand bits,
  class/sign and finite same-sign bit distance. Group, operation, class,
  total counts and command133 are likewise unbuffered. Error exit 3 means
  a completed bit mismatch; malformed inputs/tool errors use exit 2.
- Only if the required optimized exact gate actually completes and fails
  with code 3, the script builds **the same unchanged module** with
  `-Onone` and runs it against **the same vector file**. This diagnoses an
  optimization-specific native difference without regenerating the oracle
  or weakening the acceptance criterion. Even a debug PASS leaves the
  required optimized run failed. A mock shell fixture independently
  checked optimized 0/2/3 propagation and debug-only-on-3 behaviour.
- Separate scope: no candidate arithmetic, solver site, source pin, test
  count, bit acceptance or application/workflow was modified by these
  diagnostics. Read the actual Mac unbuffered witness/digests before
  deciding whether the issue is intermediate rounding, V8's native build,
  Swift optimization, or another cause. Do not select fused operations
  merely because a single synthetic sentinel happens to match.

## Minimal proposed next experiment (integrator-owned)

1. Run `verify-angles.sh` on the same Mac/Node version. If *any* candidate
   bit differs, stop and diagnose the exact argument/operation. Do not
   change the existing physics or acceptance tolerance.
2. In an isolated diagnostic build only, link the candidate and change
   `PassMotion` heading call at the observed first divergent site to
   `PinnedV8Angles.atan2(p.vx, p.v)`. Repeat exact command133 and earliest
   cumulative field-difference localization before expanding scope. Existing
   state/receipt tests and source-seeded one-tick checks must remain intact.
3. If an earlier/different physical angle divergence is observed, use the
   exact site audit above to qualify the minimal additional dependency
   (including unary tire atan if demonstrated), then run **all nine**
   cumulative original ride traces with the original strict tolerance.
   Do not declare success from the isolated angle corpus, a one-case
   reduction in error, or merely seeing a new later first divergence.
4. If other functions or branch semantics still diverge, keep the work a
   development compatibility experiment with exact evidence. No unqualified
   tolerance relaxation, blanket global trig replacement, flight activation,
   or native release. A separate root-owned decision and actual native and
   device validation are mandatory.
