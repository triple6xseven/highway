# Original Wide Fisheye component for the unified Native Lab

The original source is pinned to src tree bdbde5d7dbbece7035d350a02891de8e59e17daf.
This is a reusable actual Metal scene-color resolve, not an activated lens or
a new application. NativeWideLensPlan reuses the already ported settings and
original capture/FOV math, physical diagonal sensor, radial GLSL lookup and
inverse label projection. At 70%, City 53° becomes 94.11046° and the native
Canyon 68° becomes 110.94691° capture. The actual original wide barrel
coefficient is approximately 0.422274.

Why not toggle it in the current product? X44 CityAdvancedChaseMath.validate
admits only .stockReducedNoOptics and constructs a 53°/64° view with a
qualified culling/frustum; Canyon CanyonFullSceneryData.prepare explicitly
requires 68° and checks the actual view matrix, route corridor and coverage.
Widening only projection would bypass those qualifications. This component
does not edit them or claim that wider scene coverage has passed. It also
never applies the lens to the UIKit HUD. Do not expose a working lens toggle
until the actual broader world/frustum and final resolve are both qualified.

One prepared single-sample sRGB capture per existing owner flight slot;
one same-command fullscreen triangle resolve. Existing MSAA and scene-depth
owners must supply the actual scene resolve into the capture. No per-frame
texture/pipeline allocation, no extra queue, no CPU readback or GPU wait in
runtime. The outer renderer owns presentation and commit. Capture custody
remains held until that exact command becomes terminal, including failure.
An abandoned uncommitted command requires retiring this capture owner;
no timer, recovery guess or old receipt may release it. Off/zero curvature
requires no capture. OG is refused here, not silently mapped to Wide.
No change to physical input, solver, camera mounting or source resolution.

Capture cap 4,200,000 pixels (16.8 MB for one BGRA8 texture, theoretical
50.4 MB for three independently prepared slots), no silent quality downgrade.
The existing City/Canyon ownership and device-specific memory budgets must
be measured before integration, not inferred from that payload calculation.

Host checks use original JS capture and inverse, then execute the unchanged
original GLSL on Mesa GLES3 for 160 cases / 19,360 UV samples. Native Swift
tests exact optics, invalid extents/modes, corners and terminal custody.
GPU qualification compiles actual Metal for iPhoneOS and macOS, runs real
Metal offscreen scene texture upload + original radial resolve + byte
readback, including distinct axes, multiple strengths, reuse and overlap
refusal. It does not use or report any actual device display or gameplay.

The separate Apple geometry fixture ports the six distinct world-space color
planes from tests/lens-wide-render.mjs, runs stock direct (no lens pass) and
70%/100% with an actual perspective projection and Metal resolve, both
orientations at the 53° and 68° source mounts. It requires at least five
visible planes vs two stock, zero black boundary pixels and <1.6px inverse
label error. This is a fixed scene test, not the actual City/Canyon world.
