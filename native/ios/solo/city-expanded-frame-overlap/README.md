# Expanded City real GPU command overlap qualification

Use Build50's exact production renderer/source graph, original 11,262-tick
route, camera, selected meshes, original materials, and 986×455 extent.
For three independent real physical-route/renderer processes A1/A2/B,
capture 52 adjacent pairs (104 frames) at regular intervals and all five
streaming seams. Each mode allocates the same two color targets, same
single tracked depth texture, and two sets of readback buffers. A waits
for the first command before advancing to the next tick; B encodes the
next real accepted source while the first command may still be executing.
Each command stores and blits its own exact color/depth before the next
command reuses the tracked depth target. No draw order, graphics, physics,
or asset differences. The comparator requires deterministic A/A before
A/B and rejects any differing hash, draw count, owner, or missing tick.
It records the number of B pairs with a nonterminal previous command
before second encoding, paired elapsed work, and allocated Metal bytes.
A Mac measurement is not XS Max FPS, and blit/readback is test overhead.
No drawable or control grant is fabricated, and no product switch, IPA,
or new edition is created here. Follow up only with actual GPU evidence;
a queue with zero witnessed overlap cannot establish overlap performance.

## First Apple outcome and targeted second experiment

Artifact 18353857092 (run 53022434710) was hash-verified. A/A color
differed at tick 0 only; A1/B differed at 9120, 9121 only. Depth,
owner and draw counts matched for every one of the 104 frames in all
three lanes. B witnessed a nonterminal first command in all 52 pairs.
This is a failed exact-equivalence qualification, not permission to
activate overlap. Raw pixel evidence was missing from that run.

The second experiment retains the exact acceptance comparator and adds
authenticated raw color/depth captures at the three divergent ticks and
five adjacent controls, stable material/camera/traffic/parked/damage/glow/
facade/draw-order fingerprints on all 104 frames, and C with independent
second depth storage to separate a shared attachment hazard from other
sources. All four modes allocate the same two depths. The diagnostic
report contains pixel bounds, channel deltas and source differences; it
does not relax even one mismatching pixel, and it lists mismatches outside
the captured subset. The additional CPU instrumentation means elapsed
times here are diagnostic, not comparable performance measurements.
