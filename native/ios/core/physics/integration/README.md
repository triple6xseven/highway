# Native current standalone-pass motion integration candidate

**Host parity candidate, not linked to the Metal renderer or a live physics
session.** This transfers the supported trailing translation/yaw stage of
`src/physics/vehicle.js` from
`2bb35b1ea71b80acae63d5effbf8e616adc08274`.

All 33 current stock vehicles and Sport/Pro/Noobies select the same
non-body final-stage calculation; mass and drag are exact generated stock
values. The typed previous state owns the prior road-frame pose and
yaw-rate; the post-force input owns the *actual* integrated yaw-rate, tire
speeds, ax/ay, load, grade force, filtered pedals and route observations.
Neither tier recomputes assists, tires, suspension, moment or collision.

Implemented:

- Resistance in the original tangent; grade force and cross-slope with
  the current airborne bank exclusion; nonnegative station advance and
  exact curvature rotation of forward/right velocity.
- Trapezoidal yaw integration using both prior and post-force yaw rate,
  single angular wrap, heading/slip, signed body longitudinal/lateral
  velocity, preservation of post-force wheel speeds.
- Current stalled-spin latch, straight/controlled-catch gates including
  load/speed/yaw-rate/rail-gap/impact, and original low-speed static hold
  including wheel-memory reset, zero displacement and bounded yaw return.
- Input/state validation and atomic output acceptance, without silently
  clamping unsupported numeric state into a new physical regime.

The API requires the current stock forward standalone pass context and
modern deflection. It rejects City/free/reverse/Adrenaline/Highway brake-pivot
settings, unsupported versions, tuned/prototype vehicles, body-contact or
tumble paths, and line-lock/burn. Normal non-tumble airborne translation is
supported but launch, free-body attitude, landing, rail/contact impulses,
reverse-driving kinematics and scoring remain outer/separate stages.
Negative body longitudinal speed during a spin is supported; it is not
the separate reverse-driving mode. This component grants no leaderboard or
online-session authority.

Run the standalone host gate with Node and swiftc:

```sh
sh native/ios/core/physics/integration/tests/verify-motion.sh
```

The pinned original full-step function is executed directly alongside an
in-memory, separately imported copy with exactly one boundary observer
inserted (relative import specifiers are rebased to their pinned module
URLs). A verbatim byte-for-byte suffix is also executed from the captured
state and independently from synthetic boundary inputs. The fixture
generator requires uninstrumented full-step output, instrumented output and
suffix replay to agree exactly before emitting the native witness rows.

15,642 rows cover 9,504 original full-step captures and 6,138 exact suffix
boundary cases, including threshold/equality witnesses for stationary hold,
spin catch refusal, yaw seam, grade, airborne bank, denominator floor and
signed velocity. Source/module/profile and extracted-stage hashes are pinned
in `tests/oracle-lock.json`. The stage suffix SHA-256 is
`7cdb45eb85dbc4e393bbc5c993d1d25c150de8d8ed8b9ff69118512c486cdd57`.
The ~18.3 MB deterministic oracle is generated locally, never bundled.
Native tests compare exact latch decisions, all twelve numeric motion
channels within absolute 1e-10 / relative 2e-12 tolerance, and malformed or
unsupported state rejection without mutation.

The JS source oracle and separate Python operation-order mirror passed.
The local Linux worker has no Swift compiler; actual native compilation and
execution require macOS CI. These are isolated stage equivalence receipts,
not full vehicle simulation, native gameplay or physical-device evidence.
