# First live integration: native vehicle sound in existing X35

This is a product integration, not another renderer or app. It takes the
actual previously published X35 startup hotfix `0a7d0cb408d7595b0b17517c0ecad02208e94583`,
uses the same unified UIKit app, actual City and Downhill controllers and
fixed 120 Hz physics owners. The seven checked preimages are exact;
the other 145 owners and all original build flags are unchanged.
Eight new source files are explicit (160 total). Both City and Canyon
submit only after each genuine committed tick. A refused tick, waiting grid,
stale input, paused stage, background, or recorded replay cannot submit
or cause sound. Existing physical state and scheduling remain untouched.

One process-host AVAudioEngine, one prepared waveform bank/source node,
token per actual gameplay run (City or Downhill), source mute before stop,
no automatic playback on foreground/interruption, no per-frame mesh or
audio-node allocation, no music and no network path. The current native
product has only stock ZXC31 on these bounded drive modes. Voices for the
other 32 cars are already source-qualified, but are NOT selected before
the actual car/physics owner supports them. Unsupported City airborne
and contact channels are not simulated by the audio bridge. The existing
clear-weather solver inputs remain clear. Ambient honors the silent
switch and mixes with other apps.

Host qualification: actual committed Canyon frame owner with and without
the callback (328 committed ticks, full frame values equal); actual City
physical session (120 committed ticks, independent silent session state
equal) and actual vehicle DSP target admission on all 448 committed ticks.
Old run, duplicate tick, decreasing counted hit, nonfinite sample, stale
stop and post-pause input refuse; first counted hit state does not replay
old impact. The original source-engine oracle is a separate check. This
does NOT claim physical iPhone playback, audio timing or thermal evidence.

Build graph: `python3 -B build-graph.py /exact/x35 --graph-only`
for lexical source verification; `--host-check` consumes actual solver
owners, then `--asset-root PATH --output PATH` on Apple SDK for a real
optimized same-ID unsigned arm64 iPhoneOS IPA version 0.1.6 (37).
The product keeps the ten original Metal libraries, all resources and
exact bundle ID. Independent artifact verification and append-only release
to ios-downloads occur only after genuine Apple SDK and AVFoundation
qualification. The earlier working startup fix remains available and
unchanged; no main, direct port, stable alias or other agent branch edits.
Physical iPhone acceptance: drive and hear the engine in City/Downhill,
pause and confirm silence, switch modes, recorded preview stays silent,
background and explicit Resume, repeated cycles, sound off under silent
switch. No fake report if physical device is unavailable.

Next integration: move this exact narrow observer onto the qualified
X44 joined Stage (separate preimage qualification), then the already
prepared appearance/garage, actual collectibles, original solo modes,
and finally relay compatibility. X44 expanded rendering is still gated;
do not replace its physical solver or fake visual/garage receipts.

## 0.1.7 (38) — City black startup on physical iPhone

User observed black City with HUD controls on 0.1.5 (36). The supplied
report was Downhill only (4,022 committed ticks, not City evidence).
The exact old code created no displayed frame before Resume, enabled
physics after the upload, and froze on a >66.7 ms callback. The fix:
- Explicit City menu selection requests the initial run once the real
  attached landscape layout and foreground gate are satisfied; never
  resumes a later pause/foreground or an expired run.
- Initial Metal upload, real first drawable and matching terminal+
  presentation receipt are distinct. Submit at zero simulation time,
  no input lease or physical tick before the first genuine display.
  Upload/presentation wait has bounded deadlines and actionable City
  status/Copy log rather than silently driving on black.
- Accept at most the real first 8-tick interval of a longer foreground
  callback, discard the unrepresented tail, and do not pause or catch up
  after ordinary scheduling stalls. Invalid/backward time and genuine
  lifecycle cuts still fail closed.
- The local City diagnostic copy preserves its original report and adds
  startup stage, confirmed first display, committed/presented tick.
- Actual offscreen Apple gate compiles the original full 10 shader
  libraries for Mac, loads the same packaged City assets/stock loader,
  uses the actual Stage upload and encoder, completes two frames with
  first tick zero, and reads actual color bytes (not a synthetic pass).
  Require many nonblack pixels and distinct colors. Mac offscreen
  success is not a physical iPhone display pass. The device remains
  the final acceptance for the reported black screen.

Version 0.1.6 (37), if published, stays a separate archived audio
candidate based on X35 before this fix. The next recommended download
must be 38 or higher after actual qualification. No alias overwrite.
