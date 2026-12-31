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
