# Native City resolution profile, no product activation

Physical XS Max Build50 offered fixed Eco 986×455 and ~30 actual
presented FPS. Merely moving a Web game to Metal does not make it
sharper/faster. Before activating existing saved High/Ultra settings,
measure the same actual original route and source assets at 986×455
(448,630 pixels), 1120×518 (580,160, +29.3%), 1344×621 (834,624,
+86.0%). This qualifies only resolution, not higher-quality road textures,
reflection/shadow geometry, AA, or a full Ultra implementation.

Eco→sharp→high→eco2 brackets the cold/warm runner effect. Each independent
actual 11,262-tick route checks the original pose and physical windows.
Eight matched locations per mode are genuine color/depth readbacks;
PNG dimensions and stable pose/material hashes are checked, per-layer draw
count differences noted explicitly (slightly different aspect rounding
may affect culling). First five render samples are excluded uniformly from
p50/p95/max CPU/GPU timings; missing GPU timestamp is never synthesized.
Report peak Metal allocated bytes, not RSS. No downscaling or quality
change in the shipping graph, no IPA, no claim of physical iPhone FPS.
The user can visually inspect actual captures before a new mode is
considered. If a higher resolution misses the budget, optimize before
enabling rather than automatically reducing their graphics.
