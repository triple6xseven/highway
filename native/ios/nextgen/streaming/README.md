# Route-aware visual stream owner (Native Lab candidate)

This additive Swift module controls **when the selected visual assets may be prepared and published**, not what the car collides with, how it drives, or which renderer is active. It has no filesystem, network, OS, Metal, timer or task imports. It is not linked into an IPA here.

## Integration contract

1. Author stable numeric district/part IDs in the pack manifest, independent of array order and visual LOD. Existing City has persistent district numbers; give newly authored districts an explicit namespace/range rather than deriving identity from a Swift hash. Keep content revision, mesh bounds and decoded/transfer byte metadata in the manifest. An asset key includes ID, revision, explicit preset and authored LOD; a collision or save owner uses neither the latter two nor the visual cache.
2. On the producer queue, supply at most 24 route-neighbour samples with signed along-route distances in metres, exactly one current chunk (distance 0). The caller chooses branches and reverses the look-ahead window when reversing. There is no global proximity scan. Speed sets 135–373 m forward prefetch; incumbent exit bands and 75/95 m LOD transitions prevent constant reloading near a boundary. At most eight ordered demands survive, current first. Invalid samples leave the last plan intact; a rejected plan must not be used at a new position.
3. Resolve demands to the immutable manifest for the user's **explicit** preset and call `replaceDemand`. A quality change drains the old owner before allocating a new budget; allocate a new unique owner ID. A fixed revision must have fixed metadata. Split an oversized asset during authoring; a quota violation is an explicit refusal, never a fallback to a different resolution, shadow mode or mesh quality.
4. `issueLoads` returns generation-stamped tickets to a bounded external decoder. Check file/mapped, decoded, scratch and aligned destination bounds **before** allocation (the unit accounts only for declared maxima). Do CPU work off the render queue. Submit `decoded` only after terminal completion. `issueUploads(frame:headroom:)` runs at most once per strictly increasing frame and charges payload bytes and outstanding GPU command slots. Stop means no new work: revoked running loads/uploads still own their reservations. Return `uploaded` only after real GPU completion and disposal of staging, including on failure. Waiting for the GPU is not part of this interface.
5. Produce `publication(requiring:)` on transitions, **not inside draw()**. Only publish a ready immutable snapshot when all critical scene chunks (including the current one) are at their selected detail. Missing and inactive are explicit states: after teleport show a loading state rather than a black frame or the wrong street. Actual drawable presentation, simulation/input activation and first-frame evidence remain the product owner's responsibility.
6. On focus loss withdraw demand and clear planner hysteresis; an owner may resume with new tickets. On final closure call `retire`. Cancel workers indicated by `cancelledWork`, drain their terminal callbacks, and call `released` only for `awaitingRelease` after snapshots and ALL GPU readers are truly finished. The external decoder, uploader and fence tracker obey this contract; this policy does not free external resources. Reuse an owner ID only when no old receipt is possible; a monotonic session generation is preferred.

| Explicit preset | staging cap | device cap | upload per frame | max in flight | max slots incl. draining |
|---|---:|---:|---:|---:|---:|
| Eco | 6 MiB | 12 MiB | 512 KiB | 1 | 12 |
| Sharp | 8 MiB | 16 MiB | 768 KiB | 2 | 14 |
| High | 12 MiB | 24 MiB | 1 MiB | 2 | 16 |

These are **incremental streaming quotas**, not renderer totals or claims about FPS. Headroom comes from valid recent p95 CPU/GPU service, not time between display callbacks. Under tight headroom the current tile can still upload; speculative uploads are limited to one every eighth frame and only after the previous upload finishes. Unknown headroom allows one command in flight. None of these paths rewrites the selected preset.

## Reproduce

`SWIFTC=/path/to/swiftc sh check.sh` (portable Swift; tests compile with optimization and use always-on checks). The authored synthetic route exercises 324 distinct district IDs, speed variations, reversals, jumps, focus cuts, late/out-of-order receipts, slow release fences and full retirement. Reported bounds are accounted bytes based on declared fixture sizes, **not** actual RSS, Metal allocations, FPS or proof of a smooth iPhone frame. Apple/XS Max qualification must separately cover actual asset preflight, upload/reader fences, presented cadence and a thermal soak on the same route.
