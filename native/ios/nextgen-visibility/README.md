# Tidal conservative camera visibility candidate
Source-only; deliberately not enabled in the live product graph. Static mesh
index order and every authored vertex remain unchanged. Chunk bounds are
computed once from the exact authored mesh; only triangles guaranteed outside
a clip plane are omitted. No radius-based draw-distance cutoff, no physics
change, no shadow-caster filtering and no lowered resolution. A bad transform
falls back to the full 904,188 original indices. Reusable range storage is
provided by the future renderer owner.

Four chunk sizes are compared over 96 perspective directions on eight
authored roads (two actual surface-relative heights and both headings).
2,048 triangles/chunk is the initial candidate: about 62.57% fewer
submitted indices on average, p95 18 merged ordered ranges, max 19, versus
one 904,188-index draw. This is a geometric submission count, **not an
FPS, GPU-time or battery improvement claim**. A smaller chunk saves more
indices but increases encoder calls; actual Apple GPU timing must decide.
Before product admission, use the same full and culled encoder with
identical camera, shadow pages, depth/materials; require identical color
and depth buffers across several actual route poses, then measure CPU/GPU
p95, CPU allocations and device long-play temperature. If a target is
CPU/draw-call bound, keep full submission. No new app, assets or IPA.
