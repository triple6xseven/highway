# Native render slice · Midnight Touge / Kaido

`Slice.json` is an immutable offline fixture, not a simulator, input tape,
verified finish, score submission, or recording from a person's phone. It
contains the complete 2,400 m road and the first **45 s** of the existing
reference driver's stock Sport practice run (clear weather, seed 668). The
native renderer can compare its output before any physics is rewritten.
The rest of the road has geometry but no recorded car poses in this slice.

## Reproduce

From the repository root, Node 24, Git and tar, no npm install or network:

```sh
node native/ios/core/Fixtures/export-slice.mjs --check
node --test native/ios/core/Fixtures/export-slice.test.mjs
```

`--write` replaces **only** the two local generated JSON files. Review both.
The exporter loads an archived, pinned Git tree in a temporary directory.
A shallow clone without that commit must have the exact same source tree
and reference-driver blob; otherwise fetch the pinned commit. It never uses
modified worktree simulation code while claiming to have used the pin.
`provenance.json` stores the commit, tree, driver blob, fixture hash and
units/cadence. No web/IPA save data, room IDs or credentials are used.

## Schema 1

- `route`: stable source ID `canyon`, displayed name `Midnight Touge`,
  index 0, layout 1, downhill direction +1, length 2,400 m, half-width
  6.4 m. The 1,201 inclusive samples use horizontal arc station `s` every
  2 m; `x,y,z` are the original world centreline metres, `heading` and
  `bank` are radians. This particular route is unbanked.
- Coordinates are right handed: +X right at the start, +Y up, forward is
  -Z when yaw is zero. Positive driver yaw turns the forward direction
  toward +X: (sin(yaw), 0, -cos(yaw)).
- `vehicle`: stable registry ID 1 (`Kaido`), mass kg, wheelbase/track m.
  These identity dimensions are not an entire native driving model.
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
  **unmodified** original reference driver checks every recorded pose.

Only `Slice.json` is an app resource. Do not copy the exporter, provenance,
tests or their temporary Git source trees into the device bundle.
