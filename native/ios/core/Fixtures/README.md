# Native render slices · Midnight Touge / ZXC mobile and Kaido

`ZxcSlice.json` is the primary native vehicle fixture (registry ID 31,
source name `ZXC mobile`). `Slice.json` is the original, byte-identical
Kaido (ID 1) regression fixture. Both are immutable offline captures, not
simulators, input tapes, verified finishes, score submissions, or recordings
from a person's phone. Each contains the same complete 2,400 m road and the
first **45 s** of the existing reference driver's stock Sport practice run
(clear weather, seed 668). The rest of the road has geometry but no recorded
car poses in these slices. Native playback can compare its renderer against
these independent original-engine runs while native driving is developed.

| Stock model | Last station | Peak sampled speed | Max absolute lateral offset | Rail contacts |
| --- | ---: | ---: | ---: | ---: |
| ZXC mobile | 1,077.846294 m | 28.243162 m/s | 2.211182 m | 0 |
| Kaido | 1,025.190294 m | 28.054151 m/s | 1.987567 m | 0 |

Both runs are monotonic and have no airborne interval during the captured
45 seconds. Neither is a finish. ZXC uses the pinned **complete stock**
profile, with no tuning changes. The curve-aware time-line controller and
all coefficients are unchanged; only the initial vehicle registry ID differs.
Because the controller runs against each car's own state, the actual per-tick
inputs and poses differ. This is not a relabelled Kaido path.

## Reproduce

From the repository root, Node 24, Git and tar, no npm install or network:

```sh
node native/ios/core/Fixtures/export-slice.mjs --check
node --test native/ios/core/Fixtures/export-slice.test.mjs
```

`--write` replaces **only** the four local generated JSON files. Review all
changes; the Kaido fixture and provenance are protected by fixed hashes.
The exporter loads an archived, pinned Git tree in a temporary directory.
A shallow clone without that commit must have the exact same source tree
and reference-driver blob; otherwise fetch the pinned commit. It never uses
modified worktree simulation code while claiming to have used the pin.
`zxc-provenance.json` and `provenance.json` store the commit, tree, driver
blob, fixture hash and units/cadence. ZXC also pins the stock profile blob
and records the independent driver audit substitution. No web/IPA save data,
room IDs or credentials are used.

## Schema 1

- `route`: stable source ID `canyon`, displayed name `Midnight Touge`,
  index 0, layout 1, downhill direction +1, length 2,400 m, half-width
  6.4 m. The 1,201 inclusive samples use horizontal arc station `s` every
  2 m; `x,y,z` are the original world centreline metres, `heading` and
  `bank` are radians. This particular route is unbanked.
- Coordinates are right handed: +X right at the start, +Y up, forward is
  -Z when yaw is zero. Positive driver yaw turns the forward direction
  toward +X: (sin(yaw), 0, -cos(yaw)).
- `vehicle`: stable registry ID 31 (`ZXC mobile`: 1,345 kg, 2.705 m
  wheelbase, 1.75 m track), or ID 1 (`Kaido`: 1,210 kg, 2.52 m wheelbase,
  1.55 m track). These identity dimensions are not an entire native driving model.
- `frames`: 5,400 original fixed 1/120 s ticks, sampled every fourth tick
  including the initial pose (1,351 poses, 30 Hz). `t` seconds, `s`
  horizontal road station metres. World `x,z` include true lateral offset;
  `y` is road height at that offset plus the solver's flight clearance, not
  the car mesh's centre. `yaw` is absolute nose bearing, not velocity bearing;
  `speed` is hypot(longitudinal, lateral) in m/s. Output decimals are rounded
  to six places only after simulation. No controls or physics are run by the
  native playback clock.
- Direct road samples match the oracle within the output rounding. Across
  10,800 intermediate centre/edge probes on this route, linear geometry
  interpolation differs by at most 2.074 cm; this does not establish parity
  for every possible road, camera or collision. An independent run of the
  **unmodified** original reference driver checks every Kaido pose. For
  ZXC, a temporary audit copy changes exactly one model selection line to
  select ID 31 for the target downhill time run; all route and input logic
  remains pinned. It checks every ZXC pose independently. All 2,702 pose
  comparisons use the existing original solver. The fixed Kaido asset hashes
  and a negative relabelled-Kaido case guard the old reference and prevent
  treating a renamed capture as ZXC.

Only the chosen playback JSON files are app resources (`ZxcSlice.json` for
ZXC, `Slice.json` for Kaido regression if needed). Do not copy the exporter,
provenance, tests or their temporary Git source trees into the device bundle.
