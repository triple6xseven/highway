# Inactive stock ZXC independently steered front wheels

Candidate for the restricted ZXC Sport Canyon practice renderer at web
source `2bb35b1ea71b80acae63d5effbf8e616adc08274`. Opt in explicitly with
`GroundedFullSceneProjection(...,requiresContactSupport:true,requiresSteeredWheels:true)`.
Steering without matching contact support is rejected. No app, default
constructor, score, physics, input, network, shaders, source assets or build
configuration has been activated or changed.

The original mesh was exported with neutral wheel transforms already
baked into the four source index/vertex slices. Keep those slices, their
mirrored winding and normals and the same authenticated Metal buffers.
Each front uses the original source's distinct Ackermann angle
`-atan2(tan(rack),1-tan(rack)*x/2.76)` around its own baked center
`(±.849,.339,-1.38)`. The rear pair still uses its single original
chassis draw. At zero rack and in the original/default mode the wheels
remain one contiguous draw with **no** additional matrix multiplication.

The single admitted frame snapshot supplies the actual already-filtered
`assists.wheelAngle`. This exactly transfers the original browser's
**reduced-motion steering rack** (`SteeringPose.angle = d.wheelAngle`).
It intentionally does not approximate normal-motion cosmetic spring/countersteer
nor fake rolling phase from distance or the latest axle speed. The browser
integrates separate axle phases over elapsed simulation time, whereas the
current immutable native snapshot has no accumulated phase. Render/draw
callbacks may be skipped and must never be used to integrate that history.
The rear and front tyres have neutral rolling phase until a separate
physical-frame owner supplies the exact presentation history.

The tangent support map partitions the authenticated front wheel slices
and contiguous rear pair once. Exact transformed minima follow
`n·(R p+t)=(Rᵀ n)·p+n·t` in original baked coordinates, sharing the
same rack transform as the actual draw; no dynamic vertex rewrite, proxy,
extra GPU allocation, texture or upload. Original tangent support is
invoked only when the already-opted-in rigid roll or residual air pitch
requires it. Camera, immutable mechanical pose, and the original ordinary
upright chassis behavior are unchanged. This is native tangent-plane
clearance, not full piecewise curved road collision or browser image parity.
The nonzero-rack candidate adds two small indexed draw submissions
(three wheel submissions instead of one; existing body/optics unchanged)
using the same 1,415,328 material-buffer bytes.

`tests/verify-wheel-rack.sh` (Linux Swift host or macOS) verifies the exact
pinned source tree and asset digests, real source Three wheel transforms,
actual source geometry triangle corners, true source ride traces, the
actual native host touch-binding ticks, matrix/geometry support, stale
pause/reset, mismatched capability and invalid rack. The existing
`verify-zxc-live-vehicle.sh` Apple gate additionally exercises both
original and steered opt-in real Metal owners, including the actual
front matrices in the exhaustive Float world-vertex tangent check.
GPU/SDK gate and real iPhone are required before activation; Linux CPU
tests neither establish these nor measure physical FPS.
