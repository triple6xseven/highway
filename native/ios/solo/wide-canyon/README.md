# Canyon Wide Fisheye source coverage

Actual current Canyon renderer qualifies a 68° stock projection with a
three-lap road ribbon. At Wide 70% landscape the original wider FOV is
110.9469°. The prior stock far-corner radius proof is no longer sufficient:
the wider original frustum can see omitted second and even third cycles.
An actual source-geometry counterexample, not a reason to crop the view.

The pinned source route (2.4km, 1201 consecutive 2m samples) has exactly
[-1605.7059326, 0] Float32 centerline Z. The existing verified stock camera
eye lies within 20m of the actual centerline. The nearest omitted road
interval has minimum Z gap n*lapZ - 20 - 6.4 - 0.036 - 1 metres for
retained cycles [-n,n]. Require it to exceed 720*sqrt(1+(1+aspect²)*tan²
(captureFOV/2))+1, the conservative radius of the actual Metal projection.
Do not reduce source resolution, lens or draw distance. Use the smallest
proved allocation: 3, 5 or 7 laps. At 896×414/70%, payload increases from
1,629,360 to 2,715,840 bytes (about 1.09 MB); max 960×400/100% is
3,801,888 bytes. One immutable vertex/index pair; no mesh builds per frame,
only original frustum-visible contiguous sections submitted. Wider views may
increase draw workload; actual GPU timing remains unmeasured.

Original 20 scenery bodies remain unique under the separately authenticated
335.1m radial guard + maximal body reach + 1m < half-lap distance. Keep all
window bounds, nearest cycle selection, shaders and fog. Wider camera uses
the exact same previously validated stock eye, axes, source route corridor,
near/far and original matrix constructor. Sky/car/scenery/ribbon share this
actual candidate view. New explicit opt-in asset constructor binds the wide
coverage to actual ribbon creation and refuses a different drawable extent.
The default stock constructor is unchanged. Current renderer does not pass
the lens yet; no live camera selection, no fourth app, no new IPA.

Actual source witness: 14,544 views, 3,199,680 original road-envelope checks,
365 views and 1,781 potentially visible omitted boxes with old three laps;
zero with proved allocation. Host Swift derives the same 12 plans and exact
byte counts. Apple gate checks original actual mesh positions, old interior
normals, absolute dash phase, all original 24,684 faces, original source
body window placements, 14,544 actual native frusta and the 960-tick original
rail trajectory. This checks native math/geometry and iPhoneOS SDK only,
not live display or GPU timings. Wide Lens Metal resolve has a separate
actual GPU qualification. Seal build 39 unchanged until both qualify.
