# City first-frame recovery — Build 50 candidate

Input from the physical iPhone XS Max, Build 49 / source `8e03583`:
ordinary City (`bounded-four-tile-clear-chase`), 986 × 455 extent, two
attempts, zero committed ticks, zero frame submissions or presentations,
`First frame: incompatibleDrawView`, `stageUnavailable`. Nominal thermal.
The error is before drawable submission, not measured low FPS or a broken
physics loop. The exact incompatible field is not in the old diagnostic.

The old renderer treats Core Animation's color attachment like a private
texture created by our offscreen factory. The drawable is instead an
OS-owned framebuffer-only render attachment; its storage mode is not
specified by the layer configuration. The new shared attachment policy
retains private/explicit render-target validation for offscreen ownership,
permits valid persistent OS-backed framebuffer-only storage for onscreen
render, refuses memoryless/other storage, and preserves all exact device,
extent, source, queue, sample/mip, pixel-format and private depth guards.
Every legacy and expanded component now uses the same policy for its
attachment-specific requirement. No fallback framebuffer, render copy,
quality reduction or false presentation receipt. Actual first-frame error
reports the layer and target facts instead of the bare enum. Expanded mode
also records startup status/tick/presentation in its local Copy log.

Independently reproduced a latent path mismatch in the exact delivered IPA
(SHA-256 `983a09a1c06569358d98cf3f1ee796dfa0394bbd05dc4da10068e9c04a3e3cd2`):
`CityLandmarks/AssetPack.v1.json` and `CityLandmarks.metallib` do not exist.
Both owners now resolve the actual `CityAsterionLandmarks/AssetPack.v1.json`
and `Landmarks.metallib`, retaining asset validation and the same GPU device.
No duplicate pack or library. The actual Build49 phone report proves the
ordinary loader got past initialization, so this is not claimed as the
specific cause of the reported first-frame refusal.

Local Swift 6.2.3 Linux: 16 attachment cases and two invalid bundle paths,
real extracted Build49 IPA, source graph and nested build-plan construction
pass. The actual iPhoneOS SDK, Mac Metal regression and new unsigned IPA
are separate gates. The Mac probe tests a real CAMetalLayer texture if
available, never claims an onscreen receipt from a headless target. On the
physical XS Max, cold launch City and City Expanded, confirm a visible first
frame and real input after it, then Copy log. Do not equate Apple offscreen
pass with this confirmation. All other unqualified modes remain unavailable.
