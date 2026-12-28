# Kaido Pro pre-force tire localization (diagnostic-only)

Root's heading-only Mac cumulative experiment (workflow `52215563649`, job
`161469244060`) still failed the strict Kaido Pro command359 numerical
check, with **11,907** numerical / zero discrete breaches and unchanged
world-position/yaw error maxima. Thus the earlier cmd133 one-ULP *road
heading* observation alone was not a demonstrated causal force fix. This
diagnostic inspects the actual first steering tire commands, especially
zero-based original command134, and separates a displayed slip mismatch
from a physical force and future tire-memory mismatch.

No existing solver file, accepted reference, tolerance, workflow, scoring
or application is changed. The Mac contracted reference is used only as an
explicit diagnostic in a generated temporary test copy. The user-facing
ZXC Sport qualification remains separate. These checks are *source-seeded*
component probes; the existing strict cumulative entire-ride gate is still
required after an integrator-owned experimental change. No Linux result is
reported as actual Darwin, Swift, WebKit/JavaScriptCore or device evidence.

## Exact original-source witness

`generate-tire-localization.mjs` requires Node `24.24.0` / V8
`13.6.233.17-node.66`, the existing actual ride command oracle and original
source tree `2bb35b1ea71b80acae63d5effbf8e616adc08274` / tree
`bdbde5d7dbbece7035d350a02891de8e59e17daf`. It unpacks two temporary copies
of the pinned original. One original copy observes the actual input/force
seams around the real `vehicle.js` tire stage plus direct primitive calls
in `tires.js`, recording exact binary64 bit strings, not rounded decimal
snapshots. The other original copy executes unmodified. At **every** one of
963 actual Kaido Pro rail-scrapes commands the full player, outer physical,
pass, score and judge fields of both originals must agree exactly. There
are 960 actual active tire stage receipts (zero-based cmd3..962), each with
both actual front/rear inputs, all retained memory, frame rotation,
primitive arguments/results and staged slip/flex/lateral/force outputs.

Pinned source SHA-256: `vehicle.js`
`b39b04f1b16bf32611eb33d7bc54b6bdd088c2ce14958a76cfa2e363ab12f0cb`,
`tires.js` `5720317673f51d50f132ca312ff6f4eef91ab75f4a5cb55a67830ccd39282534`.
The Linux x64 source witness generated twice byte-identical (7,563 direct
math calls), SHA-256
`71e85aac6cb55016cb25f16d964211a9951059f1a923d981d0fdfea5a699de66`.

### Exact Linux observation, not an actual Mac claim

Independently evaluating the exact original *Linux* operands with Linux
system libm yields these first direct differences (all other direct
`Math.exp` and `Math.sqrt` inputs in this trace match):

| Direct primitive | First original command / axle | Original V8 result bits | Linux libm bits | Differences / actual inputs |
| --- | --- | --- | --- | ---: |
| `atan2` | 134 front | `bfab2998b03faa7e` | `bfab2998b03faa7d` | 263 / 1,171 |
| `sin` | 146 rear | `bfc27f187b2a50e3` | `bfc27f187b2a50e2` | 39 / 1,171 |
| unary `atan` | 152 rear | `bfd016f64cf5a7e4` | `bfd016f64cf5a7e3` | 46 / 1,171 |
| `exp` | none | — | — | 0 / 1,171 |
| `sqrt` | none | — | — | 0 / 2,879 |

At cmd133 all direct tire primitives match Linux libm. At cmd134 the
front `atan2(v,scale)` operands are `bfd9336a96d8a290`, `401da9409246f462`.
Original V8 result `bfab2998b03faa7e` differs from the Linux platform and
high-precision correctly-rounded real-angle result `bfab2998b03faa7d`.
The Linux case's direct rear angle, unary atan, exp, sin, sqrt results
remain exact at cmd134. The separately-rounded original source and the
explicit Mac statement-contracted source models also produce `...7e` for
these particular operands. This makes front slip (`PassTires.swift` alpha
atan2) a narrow hypothesis to verify on **actual Darwin**, not permission
to replace every angle occurrence.

`probe-one-ulp-force.mjs` independently re-executes the exact original
`vehicle.js` two-tire force span and original `tire()` from the captured
actual cmd134 source entry. The unperturbed result is bit-for-bit equal to
the actual recorded source memory and forces. Substitute **only** the one
front slip angle return for those exact operands by one adjacent binary64
word in each direction and compare all output bits. On the observed Linux
source, the direction `...7e` → `...7d` changes:

| Actual source output | Original | Perturbed | Change |
| --- | --- | --- | ---: |
| retained front flex | `bf8d2a528f193172` | `bf8d2a528f193171` | +1.734723475976807e-18 |
| physical front lateral force fy (N) | `40904b666213e8ff` | `40904b666213e8fe` | -2.2737367544323206e-13 |
| lateral acceleration ay (m/s²) | `3feb4a500755cc33` | `3feb4a500755cc31` | -2.220446049250313e-16 |
| yaw moment | `4093e6013718b380` | `4093e6013718b37f` | -2.2737367544323206e-13 |

The slip itself also changes. The opposite one-ULP direction (`...7f`)
changes only exposed slip in this seed, not physical force. This is actual
original-source sensitivity, not a demonstration of the native root cause;
Darwin must be observed at the exact Mac source operand bits. Do not treat
this sub-ULP-scale physical difference as a gameplay impact measurement.

## Native diagnostic and proposal boundary

```sh
# Actual Mac Node + Swift test, includes complete original source generation:
sh native/ios/core/physics/math/tests/tire-localization/diagnose-tires.sh
# The separate existing cumulative acceptance (integrator-owned, unchanged):
sh native/ios/core/physics/ride/tests/verify-ride.sh
```

The actual existing `PassTires.swift` (SHA-256
`5c865447d25354a36ed5e2014bca250d2c73f65e4fa5959e65b9eb6e7229cdf2`) is
compiled without edits. The script generates a temporary, source-hash-
verified observation copy of only that component, using actual shared
input/state/output/profile types and wrapping the direct math calls with
read-only argument/result observations. On **each** source-seeded command,
its normal native variant must be bit-for-bit identical to the actual
unmodified native component. A mismatching observer stops the diagnostic,
not a silently trusted altered solver. Explicit primitive diagnostics on
source argument bits distinguish Darwin from source V8 independently of
any earlier native operand divergence; actual traced math arguments and
stage fields separately detect upstream frame/operation differences.

For the same exact source-seeded axle state each command, the temporary
copy runs `.native`, `.slipOnly` (front/rear alpha `atan2` only), `.shapeOnly`
(unary shape `atan` only), and `.bothAngles` as diagnostic comparisons. The
explicit Mac reference is the already-qualified named `PinnedV8MacARM64Angles`,
not host-selected physics. Counts and first exact physical force *and*
all-state, stage and math differences are logged separately, with actual
source/native arguments and force bits for cmd134. The original strict
source-seeded numerical criterion is reported unchanged and remains a
mandatory baseline assertion. All outputs are unbuffered stderr; there is
no alternate cumulative pass gate or profile deployment.

Only if the actual Darwin cmd134 alpha operands are identical and its math
return differs from actual source, and the isolated alpha substitution
removes the real first force divergence, consider the single alpha call
experiment in a separate integrator-owned solver branch. If Darwin already
matches or another primitive/operation occurs earlier, inspect that exact
first divergence instead. Even an exact cmd134 source-seeded fix does not
qualify the accumulated Kaido Pro ride; rerun the original strict all-nine
cumulative gate with unchanged acceptance criteria and check all other
vehicles/modes remain intact. No global substitution, tolerance relaxation,
profile activation or native release. This Linux host lacks Swift; these
Mac source-seeded and actual native trace checks are still pending.
