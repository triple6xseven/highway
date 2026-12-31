# Isolated Tidal visibility qualification
Generated test-only source, not a second renderer implementation or enabled app
feature. The generator authenticates the exact live renderer and original route
checks, then changes only the camera-world draw and adds measurements. The
shadow caster function is byte-identical to the shipping encoder. The actual
district, same index buffer, stock authenticated ZXC mesh and its five opaque
draws/optic draw, sky, dusk shader, depth and blending remain identical.

Run with the already prepared native live graph and its projected Sport force
source (the output of the authenticated source projection):
```sh
bash check-visibility-host.sh "$force" "$live_graph" "$repo/native/ios"
bash check-visibility-metal.sh "$force" "$live_graph" "$repo/native/ios" \
  "$stock_base_json" "$stock_sidecar_json" "$out"
python3 -B verify-visibility-metal.py "$out/tidal-visibility-metal.json"
```
Only the second command requires macOS and real Apple SDK/Metal; no Linux
substitution for GPU or timestamp evidence. Apple must run with a genuine
Metal device, real shaders and pinned stock resources. The generated source
is temporary and a compile-time flag keeps it out of release builds.

Route frames come from the three independently qualified continuous Sport
routes, sampled through withFrame, from the original district's road strips,
ordinary input and committed motion. Camera history samples at 30 Hz; captures
are made on section entry and about every 75 m; actual camera clearance is
applied. Apple uses the authenticated ZXC contact map. Host-only run sampled
36 frames / 8 roads / 3 routes, with 18,793 committed input ticks, and about
65.17% mean reduction in submitted camera-world indices at 2,048
triangles/chunk. This is not a GPU timing result.

Paired render comparisons at 986×455 use the same world/car allocations and
same textures, with one scene command followed separately by readback. Every
BGRA word and every depth bit is compared, including sky and clear-depth
pixels. Each view has two unmeasured warmup pairs, three measured zero-shadow
refresh pairs, and two measured full-shadow-refresh pairs. Orders alternate
throughout. Both variants of each forced-refresh pair render all shadow
casters; neither variant camera-culls a shadow. Repeats must yield identical
readback hashes per pose. Counters and raw timestamps are retained per command;
the independent verifier recomputes statistics and paired deltas. A negative
GPU time delta means less time on that isolated GPU command, positive means
more. Missing/zero actual GPU timestamps are explicitly unqualified rather
than replaced by CPU time.

CPU measurement includes synchronous encoding prep, culling and actual Metal
encoder calls, excluding command commit, synchronization, readback and output.
GPU duration comes from command start/end timestamps and includes both shadow
passes in the cold stratum. There is no FPS, battery or thermal entitlement
from this benchmark. Culling remains disabled pending actual Metal pixel
parity and device-relevant timing. Before activation, compare sustained
iPhone performance with matched quality, capture present cadence and memory,
and qualify background/resume/retirement. No product, IPA or source build was
published by this isolated check.
