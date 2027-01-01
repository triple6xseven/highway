# Asterion / City Expanded: original ZXC player grounding candidate

## Verified issue in Build51 source

The original City ground shader has contact shading, but the live Asterion
uniform validator in CityStockTerrainContract.asterionSceneCandidate requires
word 14 = (0,0,0,38), word 15 = 0. The terrain contact branch requires
`extra.x>.5 && effects.y>=.1`, hence never activates. Also the old analytic
footprint references the rear-lamp world position (which now belongs to the
sprung model, about 2.23m behind root). A player can look like a model glued
over the road even when correct collision and wheel support are present.

This deliberately small quality candidate adds broad contact occlusion around
the current *chassis* (not faked sunset cast shadows) in the existing terrain
material. It neither retints the whole city nor substitutes meshes, road
patterns, textures or palette. It is an intermediate step toward deeper
light/geometry, not a solution to generic visual repetition.

The source g=ground.y/gx/gz/kind and player x/z/altitude/azimuth come from the
exact current immutable frame. Non-terrain support, unknown/excessive slope,
invalid input, and clearance ≥0.8m turn off the effect. Fragment fades on
nonmatching surface height: don't paint the terrain under a bridge or solid
roof. Preserve the existing headlight and rear-lamp contributions by shading
before those additions; fog and the original sRGB EOTF still occur afterward.
The display-referred color attenuation peaks at 43%; no new exposure transform.
There is no shadow direction switch or screen-space random mask. The vehicle
turns the rounded footprint itself.

## Candidate only (safe to reject)

`node <agent-x-owner>/native/ios/city-lab/frame/terrain/visual-context-draw/make-context-shader.mjs /tmp/legacy-terrain.metal`

`python3 prepare-candidate.py /tmp/legacy-terrain.metal <Build51-generated-Swift>/CityTerrainContextMetal.swift /tmp/new-emitted-overlay`

Script checks **exact pinned** source SHA256 before producing new files; it
fails on any drift, no in-place edits. Compile emitted owner with
CityGroundContact.swift and pair it with the emitted Metal source replacing
the old Terrain library in an isolated offscreen candidate. Fragment
buffer index2 is new, existing indices0/1 unchanged. All owner draw calls
bind 32B; only live Asterion encode enables data when explicitly compiled
with HIGHWAY_CITY_CONTACT_RECEIVER_CANDIDATE. Without that flag the uniform
is disabled and the source math returns identity. Do not mix the candidate
shader with the unmodified owner. Other routes use original shaders/owners.

Draw count, index count, buffer/texture inventory and dimensions do not
change. The fragment does add an active guard and distance test over the
already rasterized terrain; all other arithmetic is within a 3.5m patch.
The 32B constant bind costs little but **must be timed**, not assumed free.
No map, allocation, screen pass, extra depth attachment, raycast or new
draw. No traffic, physics, Garage, main, release CI or bundle changes.

## Qualification

Linux host: compile `CityGroundContact.swift tests/main.swift`; actual
Swift 6.2.3 -O passes 20,254 checks including 90°-relative sample rotation,
translation, floor slope and distinct-surface rejection, invalid/unsupported
inputs, continuous clearance fade and outside-patch identity.

Apple helper test: run `bash tests/check-apple.sh` (iOS16 Metal SDK and
macOS13 compiled kernel, readback 21,904 GPU/CPU visibility probes; disabled
and unaffected receivers must remain exact). Not run locally.

Apple full-scene A/B (parent integrator owns this):
1. Compile *both* actual legacy Metal library/owner, and candidate pair
   including its emitted .metal (iOS16 compile, Mac GPU render). First
   compare candidate-default-off frames with identical old frames (depth,
   alpha, draw counts and unchanged pixels). Refuse faulty/differing frames;
   no product activation from unit checks.
2. Run identical committed City Expanded route (existing 11,262-tick owner
   route or later continuous 324-owner route), both widths 986×455 and
   1120×518 in the same orientation. Alternate A/B runs on the same Mac,
   use identical resolution, LOD, traffic, camera, shaders except Terrain,
   warm before timing. Use the same physical hashes, render commands and
   sample ticks; retain full-color and depth readback at several stationary
   turns and on a real road gradient. Inspect that shading anchors wheels,
   doesn't darken an unrelated paved surface or the scene at large, and
   >3.5m receiver distances stay pixel-identical. Verify car headlights,
   markings, garage and recovery camera unchanged. Reject if visual seams
   appear at terrain tile edges.
3. Require equal physics bytes, original selected tiles and draw/geometry
   counts, same Metal allocation, and no new first-frame failure. Reject if
   paired p95/p99 GPU time or CPU work regress above run-to-run noise (do at
   least 3 interleaved pairs with 120+ matched frames each; target ≤0.10 ms
   paired p95 GPU delta, not lower resolution). Include the actual captures,
   not isolated kernel images. Offscreen does not prove display cadence.
4. Only then add optional product flag; compare same-device iPhone XS Max
   landscape driving quality/FPS, thermals and first-visible-frame. If a
   regression occurs, disable the flag/use prior Terrain pair. Neither Mac
   timings nor the reference math guarantee iPhone FPS stability.
