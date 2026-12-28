# Native City v1: original ZXC vertical support and curb contacts

Isolated Foundation Swift candidate on actual native City tile and
floor/contact parent `efdb94addadb9d8ebe1374f891527b81bf4ba000`,
tree `c9e5561b64c83a09cc60bc8e6761272674d3be30`. Same current bundled
web pin `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
Git source tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, City v4.
Only this new `vehicle-support/` module and its tests are changed.
No app, renderer, asset, physical vehicle, network or current release
activation.

## Actual source support contract

The original `City(668,31,'sport')` constructor produces the stock ZXC
mobile, wheelbase **2.705 m**, track **1.75 m**, front-weight fraction
**0.465** and the exact source Sport ruleset. These constants come from
the City registry, not a different native Canyon preset or a visual
vehicle mesh. Fixed 120 Hz, clear weather, stock standalone street
scope in the four real Helios Plaza owner tiles 170/171/188/189.

- `CityVehicleSupportOwner` wraps exactly one previous
  `CityContactOwner` and its same bounded `CityTileCache`. It never uses
  a copied physical world, a stale snapshot as authority, nor a render
  shape. All actual centerline/curb/terrain queries require the current
  owner lease and the current set of admitted physical tiles.
- **groundLoad:** source `drive.js::groundLoad` samples two shared
  terrain points along the actual velocity vector (even sideways
  drift), NOT car heading or an invented four-wheel terrain average.
  The source 4.5–9 m span, normal acceleration, grade normalization,
  and Sport speed-dependent launch **request** are retained unchanged.
  Slow <4 m/s, airborne, and actual structure support take the source
  zero-load branch. A launch request is not a launched vehicle.
  The exact slope/cross-slope, verges and clear stock base grip
  expression from the source motion context are returned as values;
  no trails cross these four admitted owner tiles, and nonzero loose
  input explicitly refuses.
- **Curb:** actual `curbs.js::curbHeight` bevel, face, lip, sidewalk
  back edge, dropped crosswalk ends and directional mouth opening.
  Orbital Descent ridge14 center (60,180) has a south-facing (-1)
  gate: native retains its true opening, not an uninterrupted curb
  ring. No other active trail or gate tile is invented. Paved tile
  geometry belongs to the source contact function, not decorative art.
- **WheelContact:** original source four *curb* patches, FL/FR/RL/RR
  source offsets, separately sampled actual curb height, stored
  **Float32** patch words, ready hysteresis, quiet timestamp, impulse
  thresholds, support/strut/heave/roll/pitch effects, speed loss and road
  pulse. The original source component samples curb/ripple heights,
  not four independent wheel-floor suspensions. This candidate does
  not pretend otherwise: current ground support is from the exact
  preceding floor solver, the four patches are only curb lift.
  Fast no-curb path requires all four old words to be **+0**, so a
  previous nonzero wheel still receives its falling-edge shock.
  `clear()` on actual pool/solid/graded rail support or flight resets
  ready and quiet but **retains prior patch words**. The first
  post-clear curb sample has no fabricated falling-edge impulse.

The source player step strips the previous curb lift
(`altitude -= kerbLift; kerbLift = 0`) before motion. The pure
`strippingPriorKerbLift` helper preserves this. The post-floor
`wheelContact` query requires zero prior lift and, when grounded,
a center altitude consistent with the currently queried real floor.
It returns a new support-channel body value and commits only its
own patch/contact memory. The caller's input pose is immutable.
All required actual four wheel positions must exist in the admitted
tiles (before any memory effect); source proven no-curb or clear path
does not invent additional wheel samples. Missing velocity-direction
lookahead terrain also refuses. Duplicate/backwards time, unstripped
lift, unsupported scope, invalid input, stale owner or unavailable
tile cannot partially mutate memory/time. Tile crossing or re-entry
does not reset it. A deliberate retrace contact clear preserves old
words as in source; a new/retired owner cannot resurrect old authority.

This is a fixed-pose **support component**. The actual future full
City step must keep its committed prior/next floor identity through
motion/flight/body corrections (the original walls may move after
the floor query), rather than casually resampling it as a different
surface. This candidate supports the consistent direct-query seam
and refuses unsupported unsettled grounded input. No full vehicle
integration, actual vehicle travel, collision impulse, airborne
flight/landing response, drivetrain, street-contact/curb loose ripples,
multiplayer or renderer activation is claimed. Physics data and
placement identities remain independent of authored Blender/glTF
facades, materials, art detail and visual LODs.

## Exact source arithmetic finding

The first source load test at the real 4 m/s threshold failed with
libc hypot. For actual input (2.80520209421524, 2.851462994781877),
the libc result is 4.0, but bundled Node Math.hypot is
**3.9999999999999996**, suppressing the actual lookahead branch.
No threshold, source code or force coefficient is changed. The
small finite two-argument V8 FastMathHypot calculation is adapted
from official Node v24.24.0 `deps/v8/src/builtins/math.tq` SHA256
`a877efef0ff786b2eee1cae2b768f767ef84ffe3ccbdc8ad1d49a12e1a5ecb0c`
(V8 copyright 2019, BSD; existing `native/ios/core/physics/math/V8-LICENSE.txt`).
It uses the original maximum-scale, squared terms and sqrt expression,
not a clamp or a host-selected profile. The direct oracle compares
all source velocity norms by exact IEEE word.

## Actual source oracle and gate

The oracle uses only original pinned JS/JSON source files, actual
City setup, `floorAt`, `curbHeight`, and the actual
`WheelContact.update` class. `groundLoad` is private in source
`city/drive.js`: the temporary archived test module gets only an
appended export alias, and its entire original byte prefix is
checked unchanged against the pinned Git blob
`2a60b1ae349728cb92dff3a371fb189497637d8a`. No original expression,
function, repo or actual app is modified. Scripted support-query
positions and actual component receipts are tested, not a real car
driven through a route. The source prologue's two lift-strip operations
are verified against those actual source component body outputs.

Run from repository containing exact bundled web pin (fetch if shallow),
Node 24.24.0 and actual Swift 6.1.3 Linux x64:

```sh
git fetch --no-tags origin 9c9b6057e748332cb172de3b7a96a4158debb9c6
bash native/ios/city-lab/world/vehicle-support/tests/verify-city-vehicle-support.sh
```

Actual optimized Linux Swift gate on the bundled Node source:

| Scope | Genuine source probes | Result |
| --- | ---: | --- |
| groundLoad support | 2,391 | 2,391 exact speed words, 1,914 velocity-direction lookaheads, 93 positive launch requests |
| Special load early branches | | 67 actual structure, 170 airborne samples |
| curb source | 1,792 | zero max error, actual directional mouth cut |
| WheelContact source | 7 traces / 132 steps | 98 sampled, 29 fast-clear, 5 clear (pool, solid, mouth rail, airborne) |
| Sampled wheels / memory | 392 / 528 | exact Float32 patch words throughout |
| Source transition effects | | 19 pulses, 25 falling edges, 5 retained clears, 58 cooldown-suppressed samples |
| Numeric parity | | max load 2.776e-17, floor 0, curb 0, body 3.553e-15, memory 0, wheel coordinate/height 1.777e-15 |

Owner acceptance covers missing required rear wheel at an admitted
centerline seam, separately missing actual velocity-direction terrain
sample, no partial patch/time mutation, atomic retry identical to an
uninterrupted owner, duplicate time, unstripped lift, unsupported
loose input, unknown tile, unload/re-enter without artificial clearing,
stale owner/retirement and seven unsupported modes. All actual source
support and scope tests pass with their original comparison thresholds.
All three existing Xcode project generator checks are unchanged.

Next separate milestone: connect real source drivetrain/tyre/motion,
actual prior/next support ordering and flight/landing with these
qualified geometry/support components, then sequential wall impulses,
street contact and wider Helios→Asterion route. This isolated host
qualification is not an Apple device, FPS, playable City or release claim.

Six separately compiled temporary native mutants (not committed) failed
the same actual source oracle: libc norm at sample 2 (4.0 vs original
3.9999999999999996); erased directional gate cut at curb sample 1408;
resetting Float32 words on structure clear at structure-clear-reentry/2;
ignoring previous nonzero words in the fast-clear guard at
curb-cross-fall/18; removing quiet cooldown at curb-cross-fall/6; and
bypassing actual tile residency in a required rear-wheel sample.
The final unmutated host gate passes. No comparison tolerance, source
cutoff, curb dimension, wheel geometry or support coefficient changed.
