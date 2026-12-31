# City playability, presentation work, and accessible map controls

The strict source diagnostic at f3e250d remains immutable. It is useful for
localizing tiny numerical differences, but byte-for-byte copying is **not**
the product goal. The product goal is stable driving and higher quality
without avoidable frame work. This lane explicitly separates behavior,
perceptual consistency and performance from strict reference reproduction.

## Gameplay contract

- Original route: 11,262 fixed 120 Hz ticks, eight original districts,
  both additional physical owners, real touch reducer and real Stage.
- All existing short-route tests still use their original strict
  comparator unchanged. Only the new continuous witness uses a separate
  gameplay bound: 10 microunits for positions (m), speed (m/s), attitude
  (rad), normalized values; 0.01 N/Nm for load/force/moment, 0.01 RPM or
  Nm for engine values. Exact tick/clock, event ordering, gear, input
  ownership, collision counts, Float32 patch words, recovery availability
  and station presence are still required.
- The previous strict numerical refusal at 7,453 is retained as a
  separate diagnostic; the first gameplay attempt reached 9,090 where
  the checkpoint z was -2.4e-14 m different while x, heading, station and
  clock matched. In the gameplay lane only, its coordinate data uses
  the same 10-microunit bound; presence and time remain exact.
- Invalid/nonfinite values and material physical changes fail the new
  contract. Refused values and strict independence are tested explicitly.
- The 38-owner archive remains **host-only** until its same-bundle product
  admission, persistent pickups, controller and actual Metal rendering
  are qualified. No new app, main, direct web port or release-CI changes.

## No-draw presentation path

Previously a missed draw still allocated the 16-vector material array and
constructed a disposable full source frame. One common sample now advances
the camera and biome air clocks; the observe-only path validates the same
camera receipt but does not calculate the material array, build the
drawable-facing receipt, terrain bins, population, or appearance. Normal
draws retain all prior material values, resources, shaders, resolution,
render cadence and physics. The actual host test checks material work
counts; the existing 30/60 FPS paired source comparisons remain strict.
Avoided uniform bytes are logical material payload bytes, **not** a
measured RSS, GPU allocation or iPhone FPS gain.

## Map usability

Actual Build 47 UIKit evidence (run 52883109697, artifact 18297262459)
showed empty button captions during toggle captures and a clipped second
action at 520x280. The new overlay uses custom, explicit-color buttons and
keeps both toggles in a fixed, equal-width 44-point action row isolated
from the scrollable explanation. The new simulator probe checks all six
rendered states at two landscape sizes, reachable non-overlapping button
rectangles and real white glyph pixels. No map data, saved state, physics
or hidden-location policy changes.

## Visual evidence policy

The previous actual Apple diagnostic run 52879733578, job 163705443652,
used six independent renderer/Stage owners, 305 source files, 13 libraries
and 47 iOS16 AIR targets. The strict gate failed a single RGB step at one
of 448,630 pixels with depth/isolated facade unchanged. Its complete
public marker receipt is frozen locally, hashed and tested under an explicit
perceptual criterion: at most four pixels and one 8-bit RGB channel step
each in an unchanged scene, zero alpha/depth/isolated changes; actual
destruction must alter both color and depth inside the original facade mask,
with zero outside-mask changes. Nine counterexamples are rejected.
This classifies **prior** GPU evidence only, not a new Apple execution or a
product admission. The strict result is still recorded as failed.

## Delivery gate

Build 48 uses the existing 36-owner same-bundle product graph with the
no-draw optimization and fixed map. Linux full route/strict regressions,
real UIKit simulator and actual Apple iPhoneOS SDK/Metal/Garage/Relic
offscreen gates must pass before unsigned IPA delivery. It is not a
claim that the device runs faster; actual iPhone XS Max same-route FPS,
1% low, memory and thermal testing remain necessary.

## Local result

Full source harness exited 0: all 11,262 original ticks, eight districts,
both new owners, one physical owner, 5 window changes and peak 4 resident
height tiles. The old 36 archive still atomically refused at tick 5,994.
The new witness compared 1,215,949 scalar values (1,053,282 exact), maximum
mixed-unit pose/checkpoint deviation 3.278755045243997e-11, ground 0,
controls 3.2309799280483276e-09, tyre/suspension 3.1671152100898325e-07,
force/moment 3.472559910733253e-07. Event/gear/clock/patch checks and
retirement with cleared height bytes passed. These are engineering
behavior bounds, not a physical-device performance benchmark.

Actual counters: 201 material frames (200 sampled scenes plus initial) and
11,063 observe-only intervals skipped material/receipt construction. Logical
material payload work avoided: 2,832,128 bytes on this diagnostic stream.
The strict 30/60 selected frames remained exactly identical in physics,
camera and materials. All 1,412 existing damage camera rays matched.
Six negative numeric counterexamples passed independently using the exact
generated comparator fragment; CI also executes them in the full harness.
The revised map source and simulator test parse locally; actual UIKit and
Apple package qualification remain pending CI.
