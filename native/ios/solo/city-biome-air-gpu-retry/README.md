# Narrow repair of original biome point GPU qualification harness

Actual run 52775838775 / job 163353153518 successfully typechecked the
299-source iPhoneOS graph (`51193e4691981b93d524a32b7c6f9da94048f13fcb4e8a2d4e76e31e475513ae`)
and actual Metal 16.0 library (3 AIR triples, SHA
`809754be2f5654a8dbc170fbc7e529250b30b2783ecc635b2a435def5c895605`).
It failed *before rendering* because the standalone Mac test redeclared
`a` (command-line arguments versus color attachment). Neither an Apple
GPU result nor a failure of the renderer may be inferred.

This retry generates the exact source with only the attachment local
renamed. It pins the original test and shader, and reuses the already
qualified source witness from the original CI artifact. No original
shader, tolerance, source values, depth check or GPU count is changed.
Do not rerun the previous 299-input iPhoneOS SDK check or host replay.
The new job compiles the original Mac shader and repaired test and
executes actual hardware point readback. The source module remains an
inactive candidate; no physical device, app, or IPA claim.
