# Actual Metal terminal transport diagnostic (Build57 private preplan graph)

This is a **private qualification recipe, not a feature patch**. No repository files, shipping selector, IPA, depth/shader order, physics, frame rate or UI changes. No actual Apple execution is claimed by this package.

## Why a narrower probe

Actual prior run [53078054424](https://github.com/triple6xseven/highway/actions/runs/53078054424), job `164360975307`, proved exact iPhoneOS SDK typecheck at 02:56:04 UTC. Mac compilation emitted warnings at 03:00:33 UTC; at 03:05:13 UTC the executable threw `Fail.message("actual handler terminal missing")` through the top-level Swift error path (SIGILL). There was no flushed route/per-command line before failure. The uploaded artifact `18377596415` had two files (plan + log, 5963 bytes), no actual sample JSON. No evidence yet identifies which of the proposed 144 scene commands failed, GPU state at timeout, callback entry, or latch acceptance.

The previous ticket retained the command, full exact identity, per-command latch and semaphore; only a matching actual terminal callback signalled it. A timeout alone cannot distinguish GPU scheduling/work, driver callback delivery, callback entry/latch rejection, or waiting on the main actor. It is not proof of an actor deadlock or `.error`. Apple's [completion handler documentation](https://developer.apple.com/documentation/metal/mtlcommandbuffer/addcompletedhandler%28_%3A%29) describes the driver callback after command execution. Its [`waitUntilCompleted`](https://developer.apple.com/documentation/metal/mtlcommandbuffer/waituntilcompleted%28%29) also waits for completion callbacks, so the prior successful synchronous upload does not prove independent async delivery. A [scheduled handler](https://developer.apple.com/documentation/metal/mtlcommandbuffer/addscheduledhandler%28_%3A%29) is an additional real observation, not completion authority.

Actual Build57 iPhone report: 728 callbacks, 356 `gpuBusy`, scheduled350, terminalAwaitingConsume6, queued0. GPU p95 18.228ms/p99 18.645; sourceEncode p95 10.4ms/p99 12.651; handler p95 .659ms, MainActor p95 .215ms/max30.39; presented 30.5 FPS/p95 50.007ms at requested60. These measurements do **not** make a mailbox or terminal transport fix a 60 FPS solution; GPU p95 already exceeds 16.67ms, and only 6/356 pending are terminal transport. Separate serial CPU→GPU overlap qualification remains the relevant candidate; this package only diagnoses why the preceding exact Apple qualification did not produce evidence.

## Order of operations

1. Run the tiny standalone **one-command primitive** on actual Apple Metal. It does compile a tiny real pipeline, issue actual private BGRA8Unorm_srgb + depth32Float rendering and same-command color readback. The receipt/latch types are extracted verbatim from the pinned production Stage source. Logical identity in this primitive is EXPLICITLY TEST-ONLY, never a Stage/display grant. No route or product changes. Expected output `PLAN.json`, `ACTUAL-PRIMITIVE-TERMINAL.json` and flushed `TERMINAL_PRIMITIVE_PASS` only after nonblank actual distinct color samples read after the matching original terminal receipt.

```sh
python3 -B run-primitive.py "$GRAPH/CityPracticeStage.swift" "$FRESH_OUT_PRIMITIVE"
```

2. Only after inspecting primitive outcome, run **one exact actual City command**. No 144-command repeat. Exact private graph from the failed run, same pinned resource assembly and initial Orbital state `(0,127)`, zero physical ticks. The actual Stage and shared scene encoder, immutable original upload, one exact initial scene, same existing command queue, retained GPU renderer/attachments and actual nonpresentation identity minted inside the genuine accepted source lease. Actual source/owner checks and one-shot duplicate refusal remain. The diagnostic scene alone is issued once, with actual original source geometry/layers and original depth store `.dontCare`; no second scene or drawable. The immutable resource upload is the known preexisting separate synchronous upload and explicitly logged. It is not a diagnostic completion substitute. Actual successful matching scene receipt is required before pause/retire; no false first-display grant, no product permission. The Mac diagnostic compiles `-Onone -whole-module-optimization` to avoid expensive repeat optimized link; this is not a CPU/GPU timing benchmark. Do not repeat the already-passed iPhoneOS SDK gate for this identical private graph.

```sh
python3 -B run-city.py REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 WAVE48 SOUTH206 FROZEN_PREPLAN_OVERLAY FRESH_OUT_CITY
```

Inputs are precisely those of the previous overlap runner (13 args); local exact example:

```sh
REPO=/tmp/highway-ashley
OWNER=/tmp/hwy-swap/owner
GRAPH=/workspace/scratch/54db85c7c904/wave48-capsule/selected48
P=/tmp/hwy-city-wave48-routes/resources
python3 -B run-city.py "$REPO" "$OWNER" "$GRAPH" \
 /tmp/hwy-swap/scene-assets/registry.json \
 /tmp/hwy-swap/scene-assets/asterion-facades \
 /tmp/hwy-swap/scene-assets/damage38.json \
 "$P/CityFullHeightStoreV1" \
 "$P/CityHeliosPhysicalAssetsX44/terrain-asterion-39.json" \
 "$P/CityHeliosPhysicalAssetsX44/terrain-asterion-41.json" \
 "$P/CityHeliosPhysicalAssetsX44/terrain-asterion-48.json" \
 /tmp/hwy-city-wave48-routes/tapes/south206.json \
 /tmp/hwy-build57-overlap/overlay "$FRESH_OUT_CITY"
```

Use explicit fresh Apple runner paths, not these local scratch paths. Actual JSON output `ACTUAL-CITY-FIRST-TERMINAL.json`. On controlled failure exits with log/error and preserves diagnostic JSON if the command reached the receipt test. If even earlier encode/upload fails, the separately flushed stage/upload/encode markers identify the last observed stage. A preflight assertion stops rather than silently accepting changed source or resource pins. `--check-plan` can precede both commands on Linux or Apple; it creates fresh plan, performs lexical parse and pinned asset/resource plan only.

## Transport evidence and interpretation

- Exact original latch still the sole completion gate. An actual same-command scheduled handler, original-style completion callback registered on MainActor and separate nonisolated observer record actual status, timestamps, actual error domain/code/description, thread and object identity. Observer does not record into latch, post a receipt, signal or release anything.
- Short explicit blocked control (250ms, prior blocked up to 5s). Then cooperatively yield MainActor via `Task.sleep` in bounded 10s window, sampling actual command status. It never uses `waitUntilCompleted` / `completed()` to replace diagnostic receipt, or infer receipt from status. No second diagnostic command, no reuse of target/slot while pending. Every live status sample uses flushed `FileHandle` stdout, final bounded JSON atomic. Actual matching error receipt stays failure; foreign/nonterminal/observer-only not sufficient. Controlled top-level catch writes error rather than throwing to SIGILL.
- If original receipt during block: the old synchronous-style callback can deliver while MainActor waits, disproving universal starvation for this actual case. It does not prove all 144 workload commands succeed.
- If actual status terminal at block end but no latch then matching handler enters after cooperative yield: transport/starvation hypothesis strengthened; no unsupported blanket actor-cause claim. Report actual status and receipt time independently.
- If status nonterminal at block end and receipt later: actual command was not terminal at that observation; no proof of actor blockage.
- If observer sees actual same-command terminal without original matching receipt: isolate original registration or latch, not GPU/display. If status terminal but neither receipt: diagnose callback delivery; fail closed. If no observed terminal or receipt: bounded failure in scheduling/work/driver unknown; inspect actual status/error/scheduled marker, do not move on to 144-command run or claim a speed result.
- An actual successful diagnostic on both primitive and City only justifies adapting the overlap runner transport to cooperative actual-handler waiting and then performing its intended exact packet/color/AA-BB paired comparison. It is NOT a native iPhone FPS, real presentation, two-flight or performance result. No `waitUntilCompleted` substitution, manufactured display event or synthetic GPU completion accepted.

## Exact pins and local evidence

Base selected Build57 graph `04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f` (344 files). Exact previously SDK-checked private two-file preplan graph `d0b9b7f11245d2461dd1eb588771f2f885904af042888c2ac745dedc9d2211df`. Candidate Stage c7967568061f32bf5e3d81cae80e42ef07e137ab23a377c39223812b51237251, Decoration 61d577c9fb50fa5f7fca37b00bbdf620364ce15005daa9306c423a31b5f0b81d. Source Stage `1fa39108423b3dbb6c4b341eec9d841058d218876b1d120d70e14f30e7afc61e`. Receipt/latch exact extracted types SHA e7af93983680e9348ef1b40d304646625c7411621c13b33b2d16a8bd6b5991c7. South206 actual route tape authenticated by c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1 (selection plan still pins it, actual diagnostic consumes only initial state). Wave48 terrain 1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949. Full height, North39, Combined41, owner manifest, original harness are individually read and SHA-pinned by the runner. Original 95 resources/13 shaders, 18 SDK flags, 215 Mac Swift input owners. No asset modification.

Local Linux preflight **passed**: primitive lexical parse, complete candidate lexical parse, actual asset/resource assembly plans, shared helper's non-Apple compile-only typecheck against exact receipt/latch types plus unavailable-Metal declaration surface (no fake executable; not an Apple API proof). Primitive generated source SHA daa198728a42e9cc9b97a6b7453393461f9d60983aa569570de340e4067790e9, plan SHA acc3c91bd0079f405b7685b9187134f8b5cc420affc9676f33a00524f6e4c504. City generated source SHA 9bd2ac688ac02d39b2b6aa5c224e372a5d9b99cca4055bd2213fe43d2f4c3ed7, test-only appended extension SHA a7a44a3f077321601b490b9f0c7eccf9706f7771180c7a36ae30802631c6441f, plan SHA c8045a84b2e59d191afe70931726e82612f0a9c8f10467edc89a8d89e880a19d. See attached concise local plan logs, not actual GPU results. Actual Apple diagnostic pending. No new CI/repo/IPA/product activation by this isolated lane.
