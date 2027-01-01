# Original Expanded City facade visibility: isolated candidate, not enabled

Build54 uses coarse tile/frustum selection then trims only leading and trailing
192-index windows. The actual row interior is still contiguous, including
static blocks that have no possible raster contribution. The original source
facade vertex shader adds one periodic Float translation; dynamic shelter/arch
tags instead transform with mutable matrices, and all their chunks are retained.

The candidate bounds exact static vertices in the original immutable packed
base, prior and Asterion buffers once. It omits only chunks proved strictly
outside homogeneous clip planes (large Float tolerance), or OUTER chunks
for which the nearest point of the complete padded AABB is already farther
than the exact original fragment shader's unconditional discard cutoff, plus
0.125 m. The existing pinned Metal shader (SHA 267eb79f…) has no radial
discard on inner rows. Solid kinds 0/1/4/5 use the original reach; all other
admitted static kinds use the original 0.88f*reach. No reach, resolution,
texture, shader branch, alpha/dither threshold or depth setting changes. Unknown
camera/reach falls back to original draws. Every dynamic chunk is retained.
Keep the original order and index buffer. Per row trim proven exterior ends
and omit at most the two largest internal gaps of >=768 indices: max 3 ordered
draw calls; smaller gaps remain deliberately drawn.

## Host results (not actual game-camera/GPU qualification)
The original six facade data/receipt digests were verified from Build51 IPA
and match Build54 loaders. Sample 95 recorded route positions with an explicitly
approximate unoccluded chase projection; all original selected proxy rows
were resident. Actual Swift visibility code, 4709 chunks over 177 tiles:
* 4,935,948 -> 4,097,430 submitted indices, reduction 16.99%.
* 1,079 -> 1,609 facade calls, +5.58/view; 443 dynamic chunks retained.
* Independent raw triangle oracle proves all 279,506 omitted triangles:
  168,276 strictly outside a common homogeneous clip plane, 111,230 entirely
  beyond the original unconditional outer discard boundary.
* Warmed host CPU selection (NOT Metal encoding): 760 samples, p50 0.0091 ms,
  p95 0.0109 ms, max 0.286 ms on that Linux run.

This is a candidate for measurement, not guaranteed faster. Extra draw calls
and GPU work distribution may offset saved vertex/raster work; only actual
paired timing on representative GPU settles that tradeoff.

## Reproduce

    bash check-host.sh BUILD51_IPA COMPACT_ROUTE_JSON
    python3 -B verify-facade.py --check-plan REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE HEIGHT_ROOT
    python3 -B verify-facade.py REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE HEIGHT_ROOT | tee facade.log
    python3 -B verify-paired-log.py facade.log

Host requires NumPy and Swift. The graph overlay requires the pinned exact
Build54 graph (343 inputs, SHA 2da35631…) and scene/facade SHAs. The height root
must contain the authentic Build54 height.bin and height.json, checked for
exact sizes and SHA (0b86e39… and 2ac62f…); both are staged as the actual sibling
CityFullHeightStoreV1 and explicitly supplied to physical loader/archive. No
inline height fallback. Generated source is test-only; no product activation,
no repo writes, no IPA, no additional app. Host plan verified all 95 original
resources and 13 unchanged shader plans plus the explicit height siblings;
214 Mac test sources. The Apple replay advances all 11,262 original ticks,
observing all eight physical owners. Each captured real camera packet is
rendered four times in ABBA/BAAB order, full vs culled, with the exact same
actual shared-pass renderer and actual device textures. Original dynamic
transforms, traffic, terrain, street, optics, sky, glow and all other layers
are identical (their draw counts checked). Both variants store depth.
Readback commands are separate; every BGRA and depth word is compared across
A/A, B/B, A/B and A/B2; A/A or B/B nondeterminism also refuses qualification.
Raw CPU encode wall time and actual Metal start/end times are reported for
every real command. Paired GPU and CPU deltas are candidate minus baseline
(negative is less time).

The independent paired log verifier checks complete route, order, every pixel
difference count, dynamic geometry preservation and recomputes timing
statistics from raw command timestamps; reports A/A GPU timing variation.
It fails the performance gate if CPU p95 regresses, GPU p95 does not improve,
or median paired GPU gain is no larger than observed baseline A/A timing
variation. Gate exit 2 distinguishes exact-image parity without a sufficiently
clear performance benefit from malformed or differing image evidence.

Actual Mac Metal parity/timing remains pending, no claim of faster iPhone FPS,
device thermals, or presentation. If parity succeeds but timing regresses,
do not enable. Even an offscreen gain must be checked with real present
cadence and thermal/memory evidence on iPhone before default activation.
