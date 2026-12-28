# x10 → x11 Apple seam: isolated binary64 diagnostic

Baseline `f0304aa7234b2401560706f7f3327a3cd17d6f70`, exact tree
`b2a1e0c5de00a1cc7d8baf2670bf183b74f688c6`. Apple arm64 SDK typecheck
passed on run `52247391616`, as did the x9/x10 numeric gates; x11's exact
`CityControlsInput` equality failed at `curb-and-slope/43`. This branch is
only an instrumented **diagnostic**, not a parity pass, correction,
installation, app activation, release or change of test tolerances.

## Independent Linux fingerprint

Actual source City v4 `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src`
tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Node v24.24.0 Linux x64
V8 `13.6.233.17-node.66`, original observed source `curb-and-slope/43`:

| IEEE binary64 field | Word |
| --- | --- |
| azimuth | `3fe6b95ef1223410` |
| mx | `400062ef64e5c992` |
| mz | `c001dc456e93bce6` |
| source sin | `3fe4dc9e8054a3f0` |
| source cos | `3fe843d0c1196dc8` |
| source longitudinal u | `400839dcbef2b70e` |
| source lateral w | `3fb903eba635c9f0` |

Separately rounded named reference `PassReferenceTrig.node24LinuxX64`
reconstructs the exact two body words for all 1,656 original live rows on
Linux. A temporary copy of the reference changed ONLY the no-tail
kernelSin final `x + v*(s1+z*r)` into `x.addingProduct(v,s1+z*r)` (one
multiply/add contraction). On the same original 1,656 prior rows this
creates **exactly one** mismatch, at `curb-and-slope/43`: sin `...3ef`,
lateral `...ca00` instead of `...c9f0`, unchanged longitudinal. Ordinary
Linux platform trig differs on nine rows, first `east-seam/312`; contracted
body dot products differ on 815/821 rows, first `orbital-turn-nitro/38` or
`/41` (`...c9f3` or `...c9f4` at the focus instead of `...ca00`). These are
useful fingerprints, not evidence that one particular Darwin compiler
has contracted an operation. None of those mutants changes this branch.

## Separate authentic cross-host evidence

`generate-seam-probe.mjs` verifies the exact existing x11 oracle generator
Git blob `6b61687aa124261ec15898bae8cf9aa666ecabc3`. It executes that
unchanged generator in a transient data module. The only injections are
its original checkout root locator (to work without a file-module URL)
and replacement of its final JSON output with the real live rows plus
16-hex binary64 words **before** serialization. Original pinned source
imports, observed real City steps, component calls, unobserved twin
trajectories and assertions are intact. The direct JS sin/cos/u/w
observations occur after the source trajectories are complete. No new
source or external assets are loaded. The file records exact Git HEAD,
baseline, generator blob, source pin/tree and actual Node OS/arch/version
and V8. It includes numeric leaves of source world/raw command/prior floor,
original controls input and direct trigonometric projection, not user data.

The read-only dedicated workflow authenticates canonical Linux x64 Node
24.24.0 generation and actual Darwin arm64 Node 24.24.0 generation from
the identical committed source. Linux's JSON + SHA-256 are transported
within the same exact workflow run and verified on Apple. The actual
optimized Swift probe compiles the original pinned `PassReferenceTrig`,
x9/x10 bridge and x11 input types unchanged. It reports, for BOTH authentic
oracles: JS binary64 versus actual typed `JSONDecoder` field words (signed
zero counted separately), named/platform trig and projection from explicit
`Double(bitPattern:)` inputs, same projection using parsed inputs, actual
existing x10 `prepare` → x11 input equality/refusals, first differences and
focus row43. An Apple diagnostic completion may contain a mismatch and is
not a new exact qualification success. The existing x11 equality and all
production/qualification gates remain untouched.

Possible correction is conditional on actual evidence: if source words
change during decimal decode, correct only the test transport to explicit
binary64 words; if named pinned arithmetic differs on Apple for identical
canonical inputs, inspect contraction in Swift generated IR/assembly and
preserve separate rounding; if canonical named Swift still matches Linux
but Apple original JS uses a different sin, do not auto-select a host
profile or mislabel the canonical x64 reference as exact Darwin math. The
actual Darwin source remains a separate explicit qualification boundary.

## Host command / dedicated run

```sh
bash native/ios/city-lab/qualification/seam-probe/verify-seam-probe.sh host
# Explicit local source observer and later diagnostic on two same-head oracles:
bash native/ios/city-lab/qualification/seam-probe/verify-seam-probe.sh generate /tmp/source.json
bash native/ios/city-lab/qualification/seam-probe/verify-seam-probe.sh run /tmp/linux.json /tmp/apple.json
```

The `host` mode requires Linux x64 and demands exact baseline, zero actual
x10→x11 seam differences/refusals. The dedicated workflow runs only on
`agent-x/ios-native-city-x11-seam-probe-20261228`, contents/actions read,
without deployment or app builds. It publishes only short-retained
synthetic source/test diagnostic artifacts. No Metal or physical iPhone
claim is made.
