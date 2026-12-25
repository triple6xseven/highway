# Instant replay

Open **Pause → Replay** after driving for half a second, or open Replay on a result screen. The timeline covers the last 30 seconds of driving. The first shot starts shortly before the highest-priority recent highlight. Tap its name to visit the other highlights, or drag the timeline to a specific frame.

## Framing a shot

- Tap the picture or press **H** to hide or restore the controls. Space plays or pauses. Left and Right seek one second. Escape returns to the previous panel.
- The camera list and **C** cycle between chase, orbit, tracking, low road, front, trackside, rear, cockpit and Driver. Trackside holds a camera near the middle of a two-second section, then picks another point. Orbit turns around the car over time.
- Tap **1×** for half or quarter speed. Open **Export** to pause, choose Screen, portrait 9:16 or landscape 16:9, and optionally add a small Highway mark. Changing format recomputes the projection and instrument layout.
- **Photo** produces a JPEG. **Record** starts at the selected point and runs until Stop, the end of the replay or about 30 seconds of output. **Save** downloads the result. **Share** appears on devices that accept the file through the system share sheet. Save before closing Replay.
- **Copy route** shares a game URL. Opening it highlights a ride in the menu. A city link also selects the recorded starting spot when the recipient taps the city preview. A standalone mountain practice link preselects the road and direction in the Downhill chooser, without starting the drive. The fragment accepts known routes and stops only. It carries no contact data, session token, score, video or tuning.
- When browser recording is unavailable, choose a photo or hide the controls and use the device screen recorder. Some browsers support photographs but cannot record a canvas stream with sound. The game checks support at runtime.

## Data path

The simulation samples its output every six ticks at 120 Hz. A fixed circular buffer holds 601 poses at 20 Hz, including both endpoints. The typed arrays allocate 2,089,076 bytes at the first drive. A separate bounded set holds 24 participant descriptions and 16 highlights. Sampled data includes controls, driver pose and dynamics, three other drivers including their ghost-pause status, up to 72 traffic cars, nine ramps, weather time, camera and event state. Large road distances use 64-bit stations. Angles and both edges of the city use shortest-path interpolation. Warps cut to the next shot. This is a visual record, separate from the input-verified challenges.

Playback uses its own car, traffic, weather and peer objects. It reads track geometry and runs the same renderer as live driving, without ticking the race, judging a score or forwarding input. The encoder receives only the completed WebGL image and cockpit layer. A temporary canvas caps output at a 1,280-pixel long edge and requests 30 frames per second. Browser encoding speed and hardware determine the actual cadence. A temporary Web Audio destination can mix the game's own audio without access to the microphone. The engine, atmosphere and music are synthesized during playback. They can differ from the original moment. Particles, changes in traffic visibility and short sounds can also vary.

Revision 6 reserves route codes 9–11 for Volt, Halcyon and Comet without growing the ring. Bank interpolates across the ±π seam for a complete roll. Cosmetic rotor speed is reanimated on playback.

Revision 5 packs each car's mountain ID and distance in centimetres into the same exact 24-bit flag word as its driving style. No extra sample storage is needed. The player and remote drivers keep the right mountain and heading during playback. A pass change cuts the sample so the replay cannot invent a drive across unrelated roads.

In the city, revision 4 also stores up to 768 street impacts by prop ID, time and velocity. This separate log can retain a short lead-in before the first pose. Scrubbing rebuilds a private set of broken objects. Local hits trigger material sounds during playback. Jumping around the timeline stays silent. The reported byte count covers the typed arrays. The street event count is reported separately.

The buffer lives in memory for the current run. Closing Replay restores the live view. A new run or reload discards the old timeline. Video export requires a supported MediaRecorder, canvas stream and codec. Chromium on Windows produced WebM with VP8 and Opus. MP4 is probed where supported. Native iPhone and Android recording, sharing and sustained frame rates still require device verification.

## Global visual traces

HWG1 is separate from the local highlight ring. Its 32-byte header binds a recording to a course, configuration versions, car, forecast, handling and finish. The worker keeps only the current world title for each category. A 16-byte pose encodes two horizontal coordinates in centimetres, height, yaw, pitch, roll, steering, speed, braking, boost and a discontinuity flag. It contains no controller log, contacts, player identifiers or chat. The already public nickname comes from the matching row.

Live multiplayer poses, instant replay and drive rewind preserve independent full roll and endwise pitch across ±π. A City on all four wheels sends no extra pose words. An ordinary public HWG1 recording remains byte-for-byte identical. If a car physically tumbles, its public clip may carry the optional AXS1FT optical tag in header bytes 26–31. Two angle bytes encode a bounded, folded view and the lowest four bits of visual yaw identify each active axis and its back hemisphere. Old clients and workers still read that same clip; old players see modest continuous tilt, new players see the full measured orientation. Only tagged films reduce yaw resolution to 0.088°. Unsampled turns (more than half a turn between two decimated knots) are ambiguous. Existing films do not acquire a guessed pitch/roll. All ghosts, regardless of driver name, interpolate their actual yaw knots without overshoot or blending across a recovery. No score, record key, condition, route, position, speed or timestamp changes.

**Show ghosts** enables both time and drift by default. Separate cursors sample two trajectories in the same frame and gameplay camera, including the rear view. Split screen shares clip downloads between seats. The chooser can prepare the first body before the timer starts. While standings load, two local lines run against the same clock. A verified world clip replaces its own line at the current elapsed time. Changing the route or hiding a category cancels its pending selection. When two paths coincide, the car shows amber on one half and cyan on the other, keeping both badges and the recorded lane positions.

A shared world title uses one request and a Time + Drift badge. If a world title recording is unavailable, the ordinary ghost slot can play a bundled ReflexCore film. **Watch #1** follows the current winner. A verified ReflexCore result can become that winner if its time or drift is strictly better; the recording must match the ranked run’s model and finish. A player keeps the lead on a tie. Local can separately watch a personal best. All three are recordings, not live opponents.

Global rides automatically record eligible challenges and upload only on a server grant for a leading score. Showing or hiding a ghost has no effect on recording. Each of the two original bundled practice files has 32 runs, covering eight passes, two directions and two objectives; the two extra packs cover the additional roads. Each input sequence must finish twice without a crash or warp and produce identical bytes. Each file keeps every fourth pose and the exact finish. The commands below update local files only.

| Start | Pack | Bytes | Rebuild |
| --- | --- | ---: | --- |
| City portal | `public/paces.hwg` | 267,796 | `node scripts/pass-reference.mjs clear --training` |
| Main menu | `public/solo-paces.hwg` | 264,452 | `node scripts/downhill-reference.mjs` |
| Three rebuilt City passes | `public/city-extra-paces.hwg` | 96,724 | `node scripts/city-extra-pass-reference.mjs` |
| Seven additional standalone roads | `public/solo-extra-paces.hwg` | 216,356 | `node scripts/downhill-reference.mjs --local-extra` |

A new local personal best keeps a layout-bound film in that browser. Time and drift keep the exact finish, car and forecast for their own metric, and can share bytes when they are the same run. Older results with no film keep their score. The offline AI packs are layout-bound and distinct from the versioned format for public submissions.

The default interval is 50 ms. Long mountain runs repeatedly halve the existing sample count in place, up to 800 ms per knot. A complete run up to 30 minutes fits in 64,048 bytes. One trace covers the 2,400 m between timing lines. Distance, lateral offset and orientation follow the direction of travel. The reader checks the entry mode and direction. To show a recorded slide it compares the motion of the body with its recorded orientation and uses the sampled steering angle. The trace lacks per-wheel telemetry, so rolling is estimated, not replayed as measured wheelspin. City runs use `ridgeDown2` and `ridgeUp2`. Main menu runs use `descent2` and `ascent2`. A weather change keeps the same standings. Timed city events use the last gate interval from a fixed two-minute ring. Other events show a short approach to the result. Playback uses the nearest city image and shortest angle at seams.

Run `node scripts/pass-reference.mjs cycle --ghosts` or `node scripts/city-reference.mjs YYYY-MM-DD --ghosts` offline to produce base64 traces with their scorecards. The drivers repeat the same commands and compare both outputs. Neither script publishes results.


### Manual recovery crest

A successful **Recover**, not a generic warp, contact, respawn or restart, starts a 900 ms cosmetic crest. City and open-road motion packets repeat one optional integer while it is active (driver-local event ID and milliseconds remaining). Receivers only use it after accepting that seat’s pose, and a duplicate cannot prolong an event. Input-replicated open Downhill derives it from the already validated return-to-lane command. No remote sound, collision, invulnerability, score or input is generated. The competitive 1 km Ghost Sprint does not allow manual recovery.

Instant Replay packs remaining milliseconds into spare bits of each sampled driver's flags without growing its history. A validated HWG1 finish film with a recovery uses the optional `REC1FT` optical tag (or `AXR1FT` if it also contains full chassis attitude). Only those films devote the low brake-light bit to a recovery onset; brake-light precision is five bits rather than six. Positions, warp cuts, score validation, stride and byte limits do not change. The viewer shows the crest for the recorded interval beginning at the marked knot, so pausing, rewinding or watching a leader never schedules live callbacks. Decimation moves a discarded marker onto the next surviving knot just like a warp cut. Older films are never decorated retroactively. Older workers accept the envelope; old viewers show no crest, and on mixed `AXR1FT` clips they display the original bounded chassis tilt rather than the extended full tumble. Films without recoveries, including `AXS1FT`, retain their exact prior bytes.
