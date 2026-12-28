# Committed stock City ZXC presentation (inactive)

Exact integration base: published City stage `c94a2cb67cb54f9b38466fac56eca0e5f9c08927`.
Original City web source `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This
port binds the existing grounded local ZXC31 Sport/clear City session,
not Pass, imported snapshots, online players or a new vehicle solver.

## Exact source subset

- `city/view.js` calls `chassisPose` with `(x,altitude,z,airPitch,-azimuth,bank)`
  in the already-admitted grounded upright lane. This is native City yaw
  and signed terrain attitude, **not** Canyon road grade axes; no added
  contact lift, smoothing of the body root or feedback into physics.
- `cars.js` is byte-identical to the existing native ZXC geometry source
  `2bb35b1ea71b80acae63d5effbf8e616adc08274`. The real body/optical child
  has the original `T(0,.347+strut,0) Rx(pitch) Rz(roll) T(0,-.347,0)`
  local transform. Use the actual committed spring channels and source
  brake finish value. The wheel meshes are unsprung.
- The original **reduced motion** `SteeringPose.update` directly selects
  the committed `d.wheelAngle`. Reuse `ZxcNativeWheelRack`; actual source
  signed front/rear spin starts from `s/radius%tau` on the explicit view
  reset, then advances from the latest committed axle speed times elapsed
  committed simulation time divided by the verified stock radius .35.
  This is the source presentation sampling rule, not integrating every
  missed physics tick or inventing spin from only travelled distance.
  Original local `Ry(Ackermann) Rx(-spin)` around the exact baked per-wheel
  pivot is applied without undoing source mirrored scale or changing
  vertex/normal/index bytes. Rear left/right are separate matrices so
  real rolling wheels cannot be faked with a single neutral rear draw.
- The source reduced stock Chase branch has `comfort=0`, no cinematic
  `ChaseMount`, no glance/rear/ridge/flight path. Its actual velocity-slip
  direction, damped scene bearing / vertical base are preserved, including
  reverse and reset. The original normal-motion mount, damping of its
  cosmetics, takeoff/landing/tumble presentation, camera eye, boom/wall
  occlusion, lens/framing, shake, full projection, PC and app are **not**
  qualified here. Do not feed the existing Canyon chase helper in their
  place or claim a full City frame.

## Ownership / integration contract

`CityVehiclePoseBinding` stores a weak reference to the real
`CityVehicleSession`, its actual lease, current immutable visual receipt
and an independent generation. `sample` is a deliberate presentation
sample (source display dt ≤ 100ms, zero while paused), never a GPU command,
physics step, new cache or player input. It verifies the current committed
snapshot and the session's actual patch history; refuses stale/foreign
lease, unsupported flight/rigid tumble and invalid input atomically.
`withAccepted` only reads the current generation; repeated or cancelled
GPU submissions cannot change phases. It will refuse a new physical tick,
foreign frame, retirement or visible pause-state mismatch. A future stage
must continue to use its existing `CityStageFrame` / world/visual epoch
admission and call `invalidateFrame` on that epoch change. A pause→resume
with no committed tick is not independently observable in session values;
this projection is not a replacement lifecycle or GPU authorization.
`invalidateFrame` preserves actual presentation wheel history; new ride/view
reset is explicit. No app entry points or existing owners are edited.

`CityVehicleModel.metalMatrix` is the existing column-major SIMD matrix ABI.
Draw ranges match the real `ZxcLiveVehicleMetal`/native material resource:
body 0–45,948, four wheels 45,948–48,660–51,372–54,084–56,796 (exclusive
bounds), optics 0–4,392 using sprung transform. Existing live rear draw is
contiguous and neutral: a future qualified City draw owner must use both
rear ranges or explicitly refuse dynamic phase; do not activate the old
neutral renderer and claim source-equivalent spinning wheels. Reuse the
already verified buffers/materials, no new mesh or texture. The byte
resources and physical collision remain independently owned.

## Reproduction

`sh tests/verify-city-vehicle-pose.sh --cpu-only` uses the existing real
original City.step trace generator and reads only its source receipts.
The independent oracle executes actual original `makeCar`, `chassisPose`,
`SteeringPose` and the verbatim pinned reduced-Chase bearing block. It
verifies original source identity, neutral packed native body/wheel index
slices against all 61,188 current original body/wheel/optical indexed
corners, and actual Float32 instance matrix moved wheel corners. The native test
steps the real committed `CityVehicleSession` only with recorded raw
commands, and samples its immutable output at varied presentation cadence
(including skipped ticks and same-tick redraws). It also exercises failed
admissions, pause/resume, stale tokens, reentrant samples, retirement,
foreign owners and same-tick epoch invalidation. No source snapshot is
injected into the native solver.

`--negative` compiles separate wrong-yaw, common-axle, wrong sprung pivot
and unsmoothed-bearing mutants which must execute and fail the real
source oracle. `--ios-sdk` additionally requires real Apple SDK typecheck
of the identical source; host results do not prove iOS compile, actual
Metal draws, interactive City camera coverage or physical-device FPS.
