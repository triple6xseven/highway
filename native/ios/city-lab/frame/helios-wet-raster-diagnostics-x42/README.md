# X42 actionable diagnostics for the actual X40 wet-terrain raster gate

Exact integration base `374ff5795a0d04923d187716cd58708c8c1cbd8e`.
Actual X41 Apple rerun `52458211558` compiled both SDKs and Swift but
terminated with only top-level `X40RasterError.parity` / exit 132. No
per-frame stdout survived the abort; which condition failed is unknown.
This is not evidence that A/A, A/B depth, caustic color, culling or any
particular GPU driver operation was responsible.

This additive test-only directory is not a shader fix, a replacement
for X40 source, a new product material gate or an app change. `prepare.py`
authenticates the exact X40 Apple harness SHA
`776de83c332c58c1cd15912c408c0bce43aa2c575f10a1a08d9d55ceae2b9592` and
retains its complete original `RasterGPU` prefix byte-identically
(8,013 bytes, SHA
`afdda329a9fb90d605a64095eda279d42df4303706cd26f707de5a8453731c38`).
Same source cameras, textures, resources, draw order, render state,
command/blit readback, original shaders, B single expression mutation,
macOS/iPhoneOS SDKs and `-fno-fast-math`. The original X40 and half-decoder
are unmodified. The only generated-file replacement is the test main;
it evaluates all original X40 conditions in a portable diagnostic helper.

## Exact diagnosis

- Immediate stderr on setup/device, **before every actual frame and A/B/A
  draw**, after each draw with readback lengths and geometry counts. The
  actual first incomplete phase is visible even if setup/render aborts.
- Six SHA-256 values for the actual A/B/A RGBA16Float and depth32Float
  readbacks, plus separately labelled original WebGL source digests.
  A/A color, A/A depth and A/B depth are independent word comparisons.
  Log every count and first differing word with top-left pixel, lane,
  binary16/binary32 hex, and relevant decoded depth; do not treat different
  signed zeros or NaN words as equal. Expected A and actual B/A2 are named.
- Separate draw count and triangle count differences; full-frame A/B
  alpha, depth domain, clear depth, opaque alpha/depth, RGB finite/range,
  monotonic contribution, active >1,000 changes, inactive exact A/B.
  First raw pixel counterexample in every failed category. Independent
  source coverage/changed count and source probe alpha/depth/color/delta
  failures retain the actual value, expected source and original limit.
- The previous `N/200`, `N/100`, depth `.00002`, color
  `.006+.025*abs(source)` and differential `.003+.05*abs(sourceDelta)`,
  nonnegative branch, A/A and all exact same-device conditions are retained.
  The existing strict overall 32 active/8 inactive/34,599 probes/zero
  failures requirement is also retained. Diagnostic counters can be
  larger than the first old failure (all failed categories are evaluated),
  not less strict. No averaging or tolerance widening.
- Default checks all 40 frames even if some diagnostics fail, always exits
  nonzero on any failure. For quick first-counterexample triage set
  `X42_DIAGNOSTIC_FAIL_FAST=1`; partial results never return success.
  An explicit terminal stderr failure and exit 1 replace an uninformative
  unhandled Swift top-level throw. No fabricated driver receipt.

## Native host negative controls (actual Linux Swift 6.4.4 -O)

`verify-host.sh` authenticates and generates the exact source prefix,
parses the generated Apple Swift file, compiles the portable diagnostic
helper and checks its decisions against an independent strict previous
X40 predicate oracle. **280 cases**, including 22 direct negatives that
exercise all 20 diagnostic categories, two positives and 256 seeded
raw-word mutations across A/B/A color/depth. Original accept/refuse
decision matches exactly for every test. Inactive coverage with a clear
pixel signed-zero difference still fails raw A/B equality. Actual stderr
capture verifies first counterexample at frame792 x5 y7 pixel285 lane1
word1141 (`0x3c00` → `0x3c01`), six hashes and FAIL line even though
every cross-device check passes. This is a deliberately synthetic test
of the diagnostic logic, **not an Apple GPU result**.

```sh
D=native/ios/city-lab/frame/helios-wet-raster-diagnostics-x42
SWIFTC=/path/to/swiftc bash "$D/verify-host.sh"
# On the actual macOS GPU runner, same exact resources as X40:
bash "$D/verify-apple-diagnostics.sh" /path/to/CityComposedVisualAssetsV1
# Optional first failure only (cannot qualify partial frames):
X42_DIAGNOSTIC_FAIL_FAST=1 bash "$D/verify-apple-diagnostics.sh" /path/to/CityComposedVisualAssetsV1
```

Actual Apple test has **not** run here. On real failure, inspect first
`X42_RASTER_FAIL` plus hash/phase and exact pixel words before choosing
any correction. Keep the existing source reference and both same-device
and cross-device gates; require a fresh exact real raster rerun after an
identified cause is corrected. Do not activate wet material, publish an
IPA or claim physical iPhone performance from diagnostic output.
