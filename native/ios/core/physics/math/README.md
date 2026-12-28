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
quadrant and ratio thresholds, signed zeros and infinity behaviour. It now
has **two explicitly named research references**:

- `PinnedV8Angles.atan/atan2`: existing Node 24.24.0 Linux x64 separate
  operation rounding, unchanged public entry points.
- `PinnedV8MacARM64Angles.atan/atan2`: observed Node 24.24.0 macOS arm64
  within-expression contraction profile. Explicit `Double.addingProduct`
  at the five even/four odd Horner additions, final small-argument
  subtraction, and reduced correction subtraction; no contraction across
  the two final polynomial products or their sum. Source constants,
  reductions, quadrant and other branch behaviour are shared unchanged.

Neither is selected from Swift target/host architecture; a caller must
explicitly choose the named reference. No native `atan` substitution,
fit/correction factor or plain `atan(y/x)` is used. Floating-point flags
and NaN payload bits are not promised; NaN classification and all non-NaN
bits (including signed zero) are checked. Round-to-nearest binary64 is
assumed. Neither reference proves the original user's iPhone Safari/WebKit
JavaScriptCore output or physical gameplay. Do not select one as a product
physics contract or introduce platform-conditional game math without an
explicit independently qualified ruleset decision. No gameplay call is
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
# Optional source statement-contraction proof, on the Linux x64 vector file:
python3 native/ios/core/physics/math/tests/probe-statement-contraction.py ieee754.cc /tmp/angles.tsv
# Actual Swift bit-for-bit qualification on the specified Mac/Node build:
sh native/ios/core/physics/math/tests/verify-angles.sh mac-arm64-contracted
# Existing separate reference, only with the matching Linux x64 Node oracle:
# sh native/ios/core/physics/math/tests/verify-angles.sh linux-x64-separate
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

### Observed Mac failure and exact contraction localization

The second actual Mac diagnostic run, workflow `52208706824` job
`161447210887` (Apple Swift 6.1.2, arm64, Node 24.24.0), retained the exact
prior separately-rounded module. Both `-O` and `-Onone` produced **231**
nonmatching finite normal results, of which 11 are unary and 220 binary.
153 are fixed synthetic random-moderate rows and 78 are original source
angle calls. In particular, command133 is exact in the separate module;
random full-bit, threshold, signed-zero, subnormal and other special
vectors have zero differences. The exact fixed finite *input* digest
matches Linux, but the actual V8 *result* digest differs. Thus the original
standalone gate's failure is not resolved by Swift optimization mode and
is not merely changed gameplay sin/cos inputs or NaN payloads.

| Fixed input and observed output identity | Linux x64 | macOS arm64 |
| --- | --- | --- |
| Synthetic rows | 303,058 | 303,058 |
| Finite-operand rows | 302,735 | 302,735 |
| Finite input SHA-256 | `4e91d134d732dfef888b85f398ce2a3e5856aab24f25e576c459c2d7a2f9124e` | same |
| Full synthetic row SHA-256 | `14c336b5511d34bd487da9689ba41d42941d648c22021916aea57dbcad86928d` | `5cdcff155733b7235ddb3f155a7ff55ade2f95c878c0793cadd1572bd692d926` |
| Finite-operand result row SHA-256 | `88e05d960b9ada430e8a3f5226669622ffa97f8c8dd1fa55bc17bf0376633aeb` | `d2eda64f18869f51b7620c3aefbfa9cd36ab052ff237bf5db03fdecc3ffa3223` |

A Python binary64 operation-order transcription using the *actual constants
parsed from the original Swift file* matched every Linux V8 row. Forcing
GCC `-ffp-contract=fast -mfma` on the exact source originally reproduced
115 Linux deviations (73 moderate synthetic); that **aggressive** policy
is not the observed Mac one. The critical distinction is contraction within
source statements, not across them. [Clang's official floating-point
contract documentation](https://clang.llvm.org/docs/UsersManual.html#cmdoption-ffp-contract)
explains the default same-statement fusion policy. The exact Node tag's
[`tools/v8_gypfiles/toolchain.gypi`](https://raw.githubusercontent.com/nodejs/node/v24.24.0/tools/v8_gypfiles/toolchain.gypi)
(SHA-256 `a1c257b371f3deca51e9cd4f1189206d99c28cb64a3c4d53b5d920dc02053059`)
contains explicit contraction exclusions for s390x/ppc64, not ARM64;
this is source/build context, not a captured full Apple compiler command.

The independent `probe-statement-contraction.py` uses only the hash-verified
licensed upstream C++ atan/atan2 bodies. It explicitly applies `std::fma`
to the Horner additions and two final unary correction expressions, with
implicit compiler contraction disabled for both extracted implementations.
This direct source-statement experiment **exactly** reproduces:

- All **338,234** original Linux V8 result rows in separate mode.
- The complete **303,058** synthetic Mac V8 row digest, including all
  special cases, and the complete 302,735 finite-operand Mac digest.
  Exactly **153** synthetic rows change from separate mode, all moderate
  random pairs. Fusing only the final return corrections gives 152 and
  the wrong digest; fusing across `s1`, `s2` statement boundaries also
  gives the wrong result. The observed within-expression profile is not
  a fit to one mismatch or a choice of tolerance.
- Every one of the **24** actual Mac mismatch witnesses preserved from
  the unbuffered job log (`tests/mac-observed-witness.tsv`), including real
  tire shape, slip, rail, assist and heading inputs. Direct source model
  separate results match the prior Swift bits and contracted results
  match actual Mac V8 bits. An independent 2,000,000-input exploration of
  the two reduction expressions found no output difference from adding
  contractions there; the proposed minimal Swift mode leaves them alone.

This explains the empirical finite architecture divergence by the precise
source expression contraction profile. The original C++/Swift separate
reference stays defined. It is not replaced with the Mac compiler choice
or declared wrong. The explicit `PinnedV8MacARM64Angles` mode is a new
unlinked proposal which still requires an actual optimized Swift run.

The host gate now takes an explicit reference argument and checks the live
Node oracle provenance; no corpus, source pin, actual row expectation,
NaN comparison or tolerance was relaxed. It requires the complete
338,234 live oracle rows for the selected mode. Additionally, using
CryptoKit in the test only, it independently hashes the outputs of **both**
Swift reference functions for all fixed finite operands and requires both
external observed result digests above. Thus a Mac test also qualifies
that fixed Linux x64 separate-result corpus without substituting a Linux
oracle for its selected actual Mac rows. A wrong mode/source provenance,
nonmatching primary result, or either candidate digest is a failure.

Every mismatch site's first witness and the first 16 mismatches overall
are written directly to stderr via `FileHandle`, with exact a/b/expected,
candidate, platform, ratio, unary-kernel and reduction operand bits,
class/sign and finite same-sign bit distance. Group, operation, class,
total counts, selected reference, digests and command133 are likewise
unbuffered. Error exit 3 means completed native bit/digest mismatch;
malformed/provenance/tool errors use exit 2. Only a completed optimized
mismatch triggers `-Onone` diagnostic on the same vector file, and even a
debug PASS leaves the mandatory optimized gate failed. Swift/Xcode are
unavailable in this Linux development environment; the new contracted
mode has not yet been executed by Swift. No solver call, physics tolerance,
workflow, application, or native release has been changed.

## Minimal proposed next experiment (integrator-owned)

1. Run `verify-angles.sh mac-arm64-contracted` on the same Mac/Node version.
   If *any* candidate bit or independent digest differs, stop and diagnose
   the exact argument/operation. Do not change the original physics or
   acceptance tolerance. This tests a single explicit Node reference,
   not cross-browser gameplay or device equivalence.
2. Only under a separately approved explicit reference choice, in an
   isolated diagnostic build, link that qualified candidate and change
   the `PassMotion` heading call at the observed first divergent site.
   Never introduce platform-selected angle behaviour by accident. Repeat
   exact command133 and earliest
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
