# Build55 link wait — read-only CI/build-time audit

No CI dispatch, cancel, restart, repo modification, signing or product changes. All observations are from existing authenticated workflow job summaries/logs and exact local recipe. No Apple compilation performed in this audit.

## Observed actual workflow evidence (UTC)

| build | run / job | source inputs | link step start → exact link success | elapsed incl recipe prep |
|---|---|---:|---|---:|
| 53 | 53057358807 / 164293866517 | 341 | 2026-12-31 23:56:33.679806 → 2027-01-01 00:04:29.327406 | 475.648 s (7m55.65s) |
| 54 | 53059959958 / 164302797869 | 343 | 2027-01-01 00:17:08.844154 → 00:22:38.313034 | 329.469 s (5m29.47s) |

Both succeeded with the exact same pinned `native/ios/nextgen-live/verify-sdk.py` recipe SHA `cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328`; `swiftc -O -whole-module-optimization -emit-executable -Xlinker -no_adhoc_codesign`, `arm64-apple-ios16.0`, module HighwayNative, Swift language 5. Both prior runners macos-26-intel, reported image macos-26 version 20261215.0952.1, provisioner 20261207.648. Exact SDK pass time Build53 23:55:38.010068; Build54 00:16:18.307952. No direct per-frontend timing was printed, so these observed times include assembly preparation and link startup, not IRGen exclusively. GitHub links: https://github.com/triple6xseven/highway/actions/runs/53057358807/job/164293866517 and https://github.com/triple6xseven/highway/actions/runs/53059959958/job/164302797869.

Current Build55 job 164317694459 step7 was `in_progress` at 01:28:07 and again at 01:31:13, steps1–6 successful, artifact upload pending. Step7 is *combined* graph reconstruction+asset plan+standalone iPhoneOS SDK typecheck+optimized executable link+receipt; therefore the step status by itself cannot tell which compiler phase or prep is actually stalled. Live job logs returned 404 BlobNotFound at 01:28:07. Do not claim confirmed WMO hang or rerun solely from the label. Build55 actual Metal separate run53066901459 job164325005305 completed green on the exact 344-file graph 726f201c42a31b5f60e9b18d2a44eaba1ee976405d16334557adb81ba1772591, actual selected Mac source render and 10,134 tick source route success 01:18:21.227; graph pin emitted 01:10:54.184. This is separate selected Mac offscreen compile/run (not iPhoneOS full executable), so it does not prove the combined link step is successful. It establishes current shared source compiles on actual Mac and real Metal draws; UIKit/full iPhoneOS target remains separate.

Only one additional Build55 source file `CityCommandLatency.swift` and 12 modified files compared to Build54 343 graph, not large module growth. More than forty minutes vs prior 5–8m link steps is anomalous, but cannot attribute cause until actual logs/phase measurements. No source expression/compiler hang confirmed.

## Narrow safe fallback after actual timeout/failure and diagnosis only

1. Split visible workflow phase markers: graph+plan, standalone `sdk`, `link`, receipt. Log `xcodebuild -version`, `xcrun --sdk iphoneos swiftc --version`, SDK path, `sysctl -n hw.logicalcpu`, `sysctl -n hw.memsize`, `df -h`, time each actual command (Python `time.monotonic` start/end + `/usr/bin/time -lp` on Mac). The exact existing `verify-product.py` performs two disposable assembly preparations/module cache roots for SDK and link; optional shared temp/module-cache in a single controlled `sdk+link` mode removes redundant import/cache work without code/flag changes, but prior seconds/minutes these did not stall. No skipping required SDK/source evidence. A successful complete optimized iPhoneOS link inherently typechecks that exact graph; if preserving separate gate, retain separate SDK result.
2. If the WMO *backend* is actually the slow section, keep `-O` and `-whole-module-optimization`, `swift-version 5`, module name, target, all existing feature flags and no_adhoc_codesign. Add **only `-num-threads 2`** to the existing link command, optional `-driver-time-compilation` for diagnostic. Use two threads initially on existing Intel runner, not arbitrary 8 or -j. Official GitHub docs currently list standard macos-26-intel 4 CPU/14 GB; measure actual runner before choosing. Threaded WMO can increase concurrent backend peak memory, so 2 is conservative, not guaranteed faster. No module split, no `-Onone/-Osize`, no removing WMO, no changes to shaders/physics, no compiler fast-math/unchecked flags. If frontend type checking or SIL optimization itself is stalled, this option cannot make those serial phases parallel; use long-expression warning/debug timing (on diagnostic run only) and address proven expression/healthy runner instead. Do not change timeout or paid runner class blindly.

Exact minimal command delta to pinned recipe's link branch (after authorization and actual stop):

```python
# Existing exact cmd already includes the full authenticated graph,
# original feature flags, iPhoneOS16 target, module-name and language mode.
subprocess.run([*cmd, '-O', '-whole-module-optimization', '-num-threads', '2',
                '-driver-time-compilation', '-emit-executable',
                '-Xlinker', '-no_adhoc_codesign', '-o', str(exe)], check=True)
```

This changes backend partitioning and may produce a different executable binary; **not binary-equivalence proof**. Must still pass the current independent executable verification/receipt, actual source/physics and original Metal gates for the same graph/target, then physical iPhone acceptance. Use source-graph identity unchanged and record link flags/compiler version in receipt or separate evidence without silently relabeling old artifact. Exact current repo recipe pin changed only via source-locked wrapper; no module refactor. Local tiny Swift 6.2.3 Linux WMO probe verified `-num-threads 2` yields two object outputs (`A-1.o`, `Main-1.o`) instead of one monolithic `main-1.o`, same small toy result (45) and distinct executable SHA. This is option/driver behavior evidence, not actual Mac app timing or runtime parity. Driver logs `driver-0.log`, `driver-2.log`, `driver-timing.log` in scratch.

## Primary technical sources

- Swift official driver docs https://github.com/swiftlang/swift/blob/main/docs/Driver.md — WMO optimizes together, threaded mode emits one object per input and parallelizes backend; `-num-threads` controls it, `-j` controls driver subprocess jobs.
- Swift official compiler performance docs https://github.com/swiftlang/swift/blob/main/docs/CompilerPerformance.md — IRGen/LLVM phases can run multithreaded inside frontend, serial typecheck/SIL optimization is distinct.
- Swift.org official WMO overview https://www.swift.org/blog/whole-module-optimizations/ — whole Swift-module optimization retained before parallel lower-level backend.
- GitHub runner reference https://docs.github.com/en/actions/reference/runners/github-hosted-runners — Intel standard runner 4 CPU/14GB; ARM standard 3 CPU/7GB, so switching architecture blindly may worsen memory. Larger runner requires explicit cost/availability decision; not part of this recommendation.
