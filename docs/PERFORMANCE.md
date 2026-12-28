# Rendering and performance

Highway uses one WebGL 2 renderer. The original modes share a road scene. Chertogi Goroda allocates a separate scene on first entry and reuses the active car, camera, lens, tyres and control surface. A pause only submits a frame when something changes.

## Visibility

The shared controller in [visibility.js](../src/visibility.js) separates where detail starts to fade from where the renderer can reuse a slot. The road solver and simulation never use graphics settings. The following distances are budgets in metres, not measurements of visual acuity.

| Layer | Near | Far | Coordinate |
| --- | ---: | ---: | --- |
| Road and major roadside objects | 284 | 428 | Station along the strip |
| Touge valley | 213 | 335 | From the camera in 3D |
| City streets and facades | 292 | 464 | From the camera in 3D |
| City skyline | 643 | 680 | Nearest periodic copy within the smaller city |

Auto filters sustained frame pressure. It eases changes over time while active. Near and Far pin the geometric range. The load controller may still reduce detail and rendering resolution. There is one frame target independent of how often the player changes these options.

- The last Wasm sample is 448 m ahead. The renderer fades the strip before that sample. Instanced palms, scenery, traffic and ramps receive scalar coverage per placement. The fragment pattern is fixed in screen space, so there is no transparency sort or additional pass. Secondary details disappear before the silhouette. The cost is a fine pattern in the transition band.
- Rear-view placements measure from the same driver as the forward view. The spawn window limits traffic coverage to 298 m. Solo Race only places a fixed ramp when its lane safety check passes 206 m ahead. It fades in from 205 m. Nearby hazard positions, simulation and collisions are unchanged.
- The city sends one extra instanced draw of simple boxes. A shader selects the nearest copy of each obstacle on the torus. Larger street tiles are culled against their true bounds. Facades converge to matching colours before disappearing. Road grain uses mipmaps and up to 4× anisotropy when supported.
- City ornament is part of the 120 m block meshes. The 1,024² periodic ground texture bakes static shadows and three channels of light spill. Signs use a shared 512 × 1,024 atlas. An optional point pass adds halos. Palm crowns reuse the highway model and the nearest 48 visible slots, or 22 under pressure.
- Touge chooses among 20 cached sections by camera position on the nearest lap. It prebuilds one extra nearby section per frame. A secondary curved deck closes gaps when you can see a different segment across a hairpin. The full-detail driving strip remains centred on the player.
- The original game uses one multisample target and a post-processing pass. Pressure changes are based on frame intervals, not a sensor for temperature or GPU execution time.

Mountain section assembly reuses the 2 m centreline samples across stacked roadside bands and reuses the trigonometry for repeatedly placed cone shapes. An alternating Windows benchmark with 280 post-warmup Foxfire Steps sections per version measured a median of 1.419 ms before and 1.136 ms after (p95 2.942 ms and 2.434 ms). Geometry and lighting buffers matched byte-for-byte across all 320 solo and connected section variants. These are CPU build timings, not phone frame rates.

Valley buildings now find nearby road samples in 16 m cells instead of scanning the full 2.4 km centreline for every roof. A before/after comparison across 320 standalone and city-pass sections found identical vertices, indices, colours and light buffers. Two alternating local Windows/Node runs measured Foxfire Steps section-build p95 at 2.25 to 1.85 ms and 1.91 to 1.76 ms (560 sections per variant per run). Across all eight routes the p95 did not improve consistently. These are CPU build timings, not iPhone frame rates.

For city tile setup, the axis-aligned culling box now reuses the already computed index-window bounds. The sphere and every culling bound matched the original for all 324 tiles (590,126 vertices). In 50 interleaved desktop Chromium runs per version, total tile window/box/sphere preparation median went from 22.9 ms to 16.0 ms; p95 was 26.8 vs 27.6 ms. These are batch CPU times, not per-frame or iPhone measurements.

## Phone budgets and frame pacing

[Graphics](../src/graphics.js) chooses the starting budget locally. A reported Android platform with device memory at or below 4 GB or up to four logical cores starts Auto at a 1.18 pixel ratio ceiling, 610,000 pixels before user scaling, 30 FPS, FXAA, nearby shadows and simple reflections. Missing hints or five to six cores use a 1.52 ceiling and 1,210,000 pixels. These hints are approximate. There is no device database, fingerprint or remote lookup. Manual quality presets can override the starting profile. Battery saver caps the ratio at 1 and the unscaled area at 480,000 pixels.

Input sampling, network updates and fixed simulation ticks stay on the animation callback. A separate deadline selects which frames to submit. At a requested 30 FPS a smooth second should average four 120 Hz ticks per drawn frame. Rate limits cannot overcome the device refresh rate. Frame pressure is measured against a 30 or 60 FPS budget. A sustained overload at maximum reduction can move an automatic profile to 30 FPS. If a return to the display rate quickly falls back, the next check waits for about 9, then 18 seconds of steady 30 FPS. A sustained recovery or a graphics profile change restores the initial check. This reduces repeated pacing changes without changing input sampling or the simulation rate. On phones and tablets in Downhill or on a city pass, and on the stock adaptive landscape profile in free-drive City, Auto tries a materially smaller available render surface before pacing at 30 FPS. The HUD remains native. This targets sustained motion near 30 FPS without changing the user-selected cap or the severe-stall fallback. Physical iPhone frame-rate measurements are still needed.

The stock Auto single-view ceiling also covers a very wide mobile stage (aspect at least 2:1, DPR at least 2, short side up to 600 CSS px) alongside the existing compact landscape sizes. At 1194 × 552 and DPR 3, the initial 3D surface changes from about 2.60 million to 2.02 million pixels. Custom quality, explicitly configured options, paired views, and recording keep their own ceilings.

The View panel includes a compact telemetry overlay. The report retains 180 frame intervals and computes percentiles on request. `frameMs` is the interval between submitted frames, `simulationAndGameMs` includes the other game work since the previous draw, and `renderSubmissionMs` measures CPU time in the drawing call. When the browser exposes disjoint GPU timer queries, the optional overlay shows sampled GPU execution time. Otherwise the overlay shows CPU submission and frame intervals. A large first frame can indicate shader startup. `visibleVehicles` counts placed visible models before GPU occlusion.

A desktop Chromium test with Android hints of 3 GB, four cores, DPR 3 and an 896 × 414 viewport selected a 1057 × 489 buffer. Battery saver used 896 × 414 and averaged 4.00 simulation steps per frame at 30.01 FPS. The graphics switching smoke check ended with the same live framebuffer, renderbuffer, texture and buffer counts after 132 changes. These observations test routing, pacing and resource reuse on desktop. Battery life, sustained FPS and browser gestures still need real phones.

### Auto frame cadence on phone passes

In **Settings > View > Advanced graphics**, turn off **Adaptive quality** to keep the selected resolution, anti-aliasing, detail and effects within the device's render-surface limits. It is on by default and independent of presets and FPS. **FPS Auto** can still choose 30 FPS under pressure; a numeric limit stays selected, though the browser may deliver fewer frames. Battery saver still explicitly uses light graphics. For a clean FPS widget, choose **FPS only** in the View panel; **FPS + cap** adds the active cap and **Telemetry** replaces the widget with detailed measurements.

With adaptive quality on, Auto first tries smaller render surfaces below 38 FPS. At the final surface it enters 30 FPS pacing after two windows below 29 FPS, rather than pacing otherwise usable 29-38 FPS callbacks. A deterministic test with a 34 Hz stream of jittered callbacks verifies that Auto does not skip draws and turn isolated 33 ms gaps into 50 ms gaps. That test checks the pacing policy, not WebKit or GPU throughput.

The Auto cap also checks the browser's callback cadence (including skipped draws) on phone passes. If two roughly half-second windows remain at or below 31 callbacks/s, it stops intentionally skipping draws. It also recovers a slightly faster irregular stream up to 33 callbacks/s when the deadline itself is discarding at least 20% of arrivals and submitting fewer than 26 FPS. Two windows at 36 or more restore normal pacing. Manual 30 FPS, Battery Saver and split screen are unaffected. A deterministic low-cadence stream reproduces the formerly lost draws; this does not remove gaps where the browser supplies no callback.

## Backgrounding on iPhone

The installed game parks drawing while hidden and keeps the selected quality and ride for a normal return. A parked mountain scene drops its GPU hill and sky buffers. On Orbital, it also returns the Earth texture; an already decoded image is kept for re-upload, and an unfinished decode waits for a new foreground draw. Permanent page exit releases the rendering context. Race-result simulation and lobby profile refreshes wait for a visible page. A blocked audio graph stays suspended if the platform restarts it; explicitly allowed menu background music remains opt-in.

Build the game, then run `node tests/mobile-memory-lifecycle-live.mjs`, repeat with `--orbital`, and run `node tests/audio-interruption.mjs`. These check actual Chromium GL calls and audio clocks with controlled lifecycle events, not physical iPhone thermals or total process memory.

### Repeatable landscape check on iPhone

Use the installed Home Screen app on the same iPhone. Verify the game Build ID after any update. Keep the same landscape orientation, power mode, graphics settings, camera, car, and weather; let the phone cool between builds. For a first timing check without fence probes, use **Short local log**. When comparing extended captures, use the same capture mode on both builds. Start with **Solo → Downhill → Foxfire Steps** and chase camera. Log first-entry preparation separately from driving. For each build, collect one first-entry run and two warmed runs of 45–60 seconds along the same route; don't count menu, countdown, pause, or rotation windows as driving.

**Settings → Help → Short local log → Ride telemetry · Off** turns on local telemetry. After the run, **Copy ride log** gives drawn FPS, callback counts and window duration, p95/p99, gaps of 50 ms or more, and the actual cap and drawing buffer. For the exact build and individual hitch attribution, use a separate extended recording with **Copy frame timing detail** (below). The extended copy isn't a whole-run summary. Copying neither log uploads it. Low callback cadence and many skipped draws are different outcomes; neither log measures display presentation.

### Extended ride diagnostics

The extended action is always available in **Settings → Help**. The same button moves from **Record extended log** to **Stop recording** to **Send ride log**. Only an explicit start enables recording; GPU driver checks require separate, per-recording opt-in. A slow fence probe disables additional GPU probing for the capture to limit measurement overhead. Nothing starts on launch, and stopping never uploads. An offline attempt or a failed acknowledgement leaves the recording in the current tab for retry. Reloading or closing the game clears live and unsent recordings. The private inbox stores the five newest reports; retrying the same receipt does not consume another slot.

**Copy frame timing detail** is separate from sending. The inbox confirmation stays visible while Clipboard is working. If you copy before the inbox acknowledges the upload, copy again to include the saved report number. Your existing clipboard text or manually selected text is never rewritten by the upload.

Each new explicitly shared ride includes a coarse `platform`: `pc`, `android`, `console`, `ios` or `unknown`. It appears in copied ride logs, copied frame timing details and the private reader's output (`node scripts/ride-summary.mjs <export>`). The sender sees the same category before upload. This is what the browser reports, not a verified device model. A controller on a PC does not imply a console; browsers that hide their family can appear as Unknown or the family they advertise. No raw user-agent, controller ID or hardware identifier is added. Older v8 summaries marked `other` stay unclassified; they cannot be retroactively assigned to PC or console.

In extended logs recorded after the capped-callback accounting fix, `outsideFrame10` is the longest single wait between measured game callbacks within the reported draw interval, in tenths of a millisecond. `outsideFrameMax10` includes intervals containing intentional render skips. Skipped callbacks still run simulation and input: their measured work is included in `frameWorkMax10` and excluded from that wait. Older builds used the elapsed time since the last draw on skipped intervals, which included intervening callback work. The numeric v8 wire layout is unchanged. Read these fields alongside `capSkips`, callback spacing and the sampled queue checks; they are not a GPU duration or a measurement of physically displayed frames.

Standard extended recording keeps frame intervals, CPU stage timings and spikes without starting WebGL fences or GPU timers. Enable **Probe GPU for this recording** before recording only when investigating the GPU: driver checks can change the timings they measure. This preference resets after each capture, and the optional on-screen telemetry is independent. A log with no queue checks provides no GPU completion evidence.

For a local soak of the recorder, run `node tests/ride-trace-soak.mjs` with Chromium. A ready-to-send payload is intentionally retained until Send or Discard; the recording itself and the optional probes stop immediately. To distinguish scene warm-up from resource retention, `node tests/city-retention-live.mjs --stationary` checks repeated PC/AA toggles and surface park/resume. Run without that option for repeated simulated City routes. Its native GL name and requested buffer counts are not measurements of iOS process memory, driver-private allocations or physical FPS.

A completed queue fence only establishes completion by the next callback's poll; it cannot rule out work earlier in that gap or tell when the compositor presented a frame. In the local Chromium test, blocking the JS task queue and withholding only animation callbacks both increase `outsideFrameMax10`. Test-only timers distinguish the injected causes; no timer, attribution field or server change is added to the game. Use `node tests/ride-diagnostics.mjs --hitches` after building to repeat this comparison.

After building, run `node tests/ride-diagnostics.mjs` for a mobile-viewport run of Foxfire Steps. It exercises the unlock, manual recording, offline retry, duplicate acknowledgement and discard against a local in-memory database. It also checks that Help stays unlocked when reopening the cached game offline while recording state is cleared. It never uploads to the live inbox. This tests browser behavior, not physical iPhone performance.

Mountain draw windows can reject a group of consecutive, fully invisible bounds before scanning individual bounds. This leaves every actual index range and draw order unchanged; City tiles still use the flat scan. Across 72 warm Last Aurora poses the bounds tests fell from 30,621 to 6,902; three matched mobile-sized Chromium frames were pixel-exact with unchanged draws and buffer uploads. The interleaved local loop saved about 6 μs per sampled pose, not enough to explain a large freeze.

## City startup

The City shadow and roadside-light atlas reuses the horizontal and vertical strengths of square stamps. The 4 MiB texture is byte-identical; round stamps, yield boundaries and WebGL sampling are unchanged. In a paired Node 24 run of 152 builds per version, median process CPU time for the obstacle bake was 10.69 → 6.67 ms. This is a startup CPU benchmark, not an FPS estimate.

The tide-light texture reuses exact squared distances along each axis instead of recomputing both terms for every candidate pixel. Two interleaved local Node 24 runs gave median total generator times of 3.47 → 2.54 ms and 2.85 → 2.03 ms. The 147,456 uploaded bytes, texture settings and 16 yields stayed the same. Slowest-slice results were mixed. This is a startup CPU microbenchmark, not iPhone FPS or a claim that the longest frame improved.

An unplayed menu and a first Highway or Arcade drive do not load or evaluate the City renderer. Choosing City, a City event or Hangar, or preparing a City room loads the visual module, then uses the existing bounded geometry and shader slices. A Home Screen installation still caches the complete, hash-checked release, including this module. The offline install may download it in the background without loading it into the page; once the game has cached, the first City drive works offline. A corrupt or missing module stops the City launch with a reload notice rather than holding the menu or affecting independent modes.

In matched production builds, the decoded JavaScript in the entry and Three.js scripts decreased from 2,031,802 to 1,795,182 bytes. The separately loaded City visual module is 239,120 bytes; this moves work off the menu rather than making the entire game smaller. It also removes City shader work from an idle menu, so a first City action now waits for preparation even after a long menu visit. These are bundle sizes, not claims about phone startup or FPS.

## Inspection

Select **Settings → View → Draw distance** and inspect `window.highwayReport().drawDistance`. The object reports budgets before frustum culling. Before district decoration, at the launch of the city runway in desktop Chromium, example frames at Eco + Near submitted 25 draws and 52,254 triangles. High + Far submitted 29 draws and 85,112 triangles. Those samples use different quality presets and viewports. They are useful to check scale, not a controlled comparison of frame times.

For a quick visual check, cross the 120 m boundary on Downhill, follow the Cedar Steps hairpin, drive through the lap line, travel north from Glassline across the map edge and inspect the same road in the mirror. Verify that lights appear through the haze and the near geometry stays put. Check actual battery life, thermal behaviour and long sessions on physical phones.

### Body geometry and mobile rendering

The seven player cars use indexed strips with split normals at trim boundaries. Positions retain float precision. Normalized 16-bit normals and half-float finish channels reduce vertex bandwidth. The wheels still share one geometry per design. With one hero of each design, summing index and attribute array byte lengths once per unique geometry gives 1,973,328 bytes across 61,848 vertices, down from 3,746,136 bytes across 85,352 vertices at f334c07. This excludes textures, driver allocations and the rest of the scene. It is not a frame-rate measurement.

### City entry and Home Screen sizing

The static obstacle index enumerates only the padded cells each obstacle can touch, then applies the same exact wrap and boundary tests. On the full City map this reduces 295,488 obstacle/cell pairs to 3,810 candidates. Ordered bucket membership and all 11,308 procedural prop IDs are unchanged. In a one-core Node 24 module-evaluation comparison (32 runs per version, dependencies warmed), median CPU time was 41.16 → 8.00 ms. This is static initialization, not driving FPS or an explanation for a mid-ride hitch.

City entry prepares its geometry in small batches and uploads static maps separately. Each batch checks its time budget between builders or street cells. Individual builders and GPU work can exceed the budget. Choosing the city begins preparation before matchmaking. A cold direct invitation waits for the visual module, then finishes City preparation in bounded slices before simulation and the first City draw. A synchronous renderer fallback remains available. Street culling includes the maximum debris radius. No detail or distance settings change.

For a rotation check, emulate standalone WebKit with a 414 × 896 screen and a shortened 896 × 370 viewport. Check both document and canvas bounds after rotating to 414 × 852 and back. Physical iOS compositor coverage still requires a Home Screen device check.

### Garage resource lifetime

The preview and each remote slot retain at most two models. Geometry is released after the last user. In a Chromium garage run across 54 selections, six samples reported 25 geometries, 4 textures and 28 programs each. These renderer counters do not measure total RAM or predict iOS termination. Switching mountain routes disposes the previous route's chunk geometries while retaining shared materials.

### City and pass transitions

A reusable tile writer stages positions as Float32 and tint bytes as Uint8, then copies the active range into each persistent mesh. A side-by-side Chromium build sent every quad through both writers and compared every position and tint component. All 324 tiles (210,098 quads, 13,446,272 attribute bytes) matched. The largest active scratch allocation was 131,072 bytes across the two arrays, excluding final meshes and old allocations pending collection. This is not a measurement of total device RAM or GPU memory. Returning to the city releases the mountain chunk geometries while retaining shared materials.

### District residency

City blocks keep CPU geometry for re-entry. Once more than 48 blocks (or the visible count plus 20) have been used, a rolling scan releases at most one far GPU mesh per frame after 100 unseen frames. Index buffers remain shared. Check highwayReport().cityResident. In a Chromium run with 20 map jumps, residency fell from 71 blocks to 48 after four seconds at the last stop. The renderer geometry count fell from 156 to 133. This does not measure total GPU memory. Heap samples after five city-to-pass returns did not establish an unbounded leak. Map jumps still produced long frames.

### Fast city crossings

Above 12 m/s the renderer projects the camera frustum along the velocity vector by up to 2.15 seconds or 196 m. It submits at most one upcoming block with an empty draw range every 34 ms when a peer car is not being prepared. Three.js uploads the attributes during projection. The original index count is restored before the next visibility pass. Actual visibility wins immediately, including after warps. Speculative blocks share the residency budget above.

Check `highwayReport().cityStream` for cumulative demand loads (cold), speculative submissions (prepared), subsequent uses (hits) and releases (evicted). These are renderer decisions, not GPU timings. Approach a district at speed, turn around and cross the wrapping boundary to exercise eviction and re-entry. A local Chromium simulation covering 2.7 km at 2 m per rendered frame recorded 82 hits from 85 preparations and 66 releases. The test ran alongside two network clients and still encountered long frames.

Remote bodies, exhaust and skid systems can be prepared separately in the 155 m ahead of the visibility threshold. A near join still initializes immediately. No remote driver allocates the player-only speed streak mesh. Check two clients by approaching from opposite sides, leaving view and rejoining. Physical iOS frame pacing and memory pressure remain unverified.

### City shader first use

Link completion alone left program reflection on the first frame of new districts. During city preparation the lens collects unique program variants for the same render target. The warm loop resolves ready programs within its existing slice, with a 1.5 s fallback for pending completion. A single driver call may exceed a slice. Recheck the Three.js material program map and getUniforms behavior when upgrading Three.js.

Local Chromium diagnostic, 414 by 896 viewport, solo chase view, clear weather. Move the render pose along x = 0 from z = 700 by -3 m per submitted frame for 580 frames. Log animation intervals and WebGL getUniformLocation calls after city entry. Frames 30 and 330 took 65.8 and 68.9 ms before, 17.1 and 20.1 ms after. No location queries occurred during the final route. The longest interval was still 32.9 ms. These are individual instrumented desktop samples, not GPU timings or phone measurements.

### Music output

Each launch requests playback, including in an installed iOS web app. If the browser suspends the context, the decoder holds its initial second without polling. A normal interaction resumes playback. The app closes an idle stream after eight seconds and reconnects when the context is allowed to run. The master mute, offline fallback, visibility and pause behavior are unchanged.

The iOS decode path was exercised in desktop Chromium with explicit autoplay policies. With permission, live Chillsynth reached a running mixer before any user activation. A separate local fixture under a gesture-only policy queued 1,084 ms while suspended and played on entry to the garage, including after the connection timeout. The checks read the browser's audio state without granting activation. Safari on physical hardware may still require a gesture.

At 100% the live stream still has a pre-mix gain of 0.32. At 200% this rises to 1.48 (previously 0.64). One 4097-entry soft-knee curve is shared by the final speaker mix to reduce overload on simultaneous engine and music peaks. A Chromium run on the iOS playback path with Chillsynth changed 200 → 0 → 50 → 100 → 200, with the two sliders synchronized. No underruns appeared during the short drive. This checks gain and buffering, not speaker loudness.

### Shared city starts

City lobby preparation waits for both the driver's street warm-up and the other seats' acknowledgements before sending Start. A 20 second timeout returns a stalled launch to the lobby. City preparation begins with an explicit City start in the room. Light baking, sign atlases and street geometry yield between batches. Abbey stone meshes share their immutable attributes. Stationary street props keep the last submitted matrices until a visibility or movement change.

One desktop Chromium run through the same districts with three simulated peers showed 533 warm-up slices totalling 646 ms (largest 59 ms), versus 334 / 953 ms (largest 140 ms) previously. During 426 driving frames, main-thread draw submission median changed from 4.6 to 4.3 ms and p95 from 7 to 7.7 ms. The latter remains noisy with large outliers. This measures neither iPhone frame times nor GPU execution. Two real browser clients in an isolated Global group entered the city together and regrouped six metres apart. The sample RTT was 105/112 ms. Repeat on-device using Help's ride log.

### City instance updates

Road tiles, markers, towers, trees, the reef and train colours keep their previous instance data. A changed row extends one contiguous upload range per attribute. A draw can skip that buffer entirely when the quantized data is unchanged. Height, growth, damage, wrapped placement, level of detail and moving trains still update independently. There is no reduction in polygon count or range.

One instrumented desktop Chromium comparison against `a710411` used an 896 × 414 touch viewport at DPR 2, High, clear weather, a chase camera and three simulated peers. Drive south for 45 draws each from (480, 240), (480, 590), (-660, 570) and (0, -780), moving 1.94 m per draw and advancing traffic by 25 ms. Include the three jumps between areas and exclude the initial draw. Count the bytes and calls to WebGL `bufferSubData` during each render.

| 179 draws | Before | After |
| --- | ---: | ---: |
| Dynamic buffer bytes | 3,254,200 | 1,915,100 |
| Dynamic buffer uploads | 4,084 | 2,682 |
| Draw calls | 14,008 | 14,008 |
| Triangles | 20,179,302 | 20,179,302 |

Rolling hashes of visible road, marker, keep, train, tree and traffic instance values agreed at precision 0.00001. Static geometry uploads still peaked at 1.60 MB on a map jump. This probe measures WebGL submissions on a fixed path. It cannot predict an iPhone frame rate or real network latency.

### Global pair with both cars on screen

Two Chromium instances on one Windows GPU drove in the same private Global room. Both held throttle in Glassline, 15–17 m apart for 3.1 seconds in each sample. Identical wheel meshes use four instance transforms per car. Body, brake lights, shadows, wheel spin and steering angles stay independent. A single shared 512 × 384 glyph texture provides custom plates in the existing body pass.

Glass and plate fragments classify interpolated material tags by range. Integer equality after interpolation produced black speckling when the tag was rounded. A fixed view of two body meshes in Chromium perturbed the tags by 0.0000002384 on a subset of fragments. The previous shader changed 5,901 channel bytes and the new shader changed zero across a 5,935,104-byte readback. This is a controlled sensitivity check. Physical iPhone rendering still needs confirmation. Only visible rain with weather effects enabled and reduced motion off adds small moving highlights to the glass.

| Host camera | Earlier build | Batched wheels and plates |
|---|---:|---:|
| Detailed car draws, both visible | 14 | 8 |
| First following segment, median / p95 | 23.3 / 34.9 ms | 21.2 / 27.3 ms |
| First following segment, longest interval | 101.1 ms | 92.0 ms |
| Second following segment, median / p95 | 19.3 / 29.5 ms | 18.6 / 20.9 ms |

Both first samples ended at 974 × 450. In the second sample the earlier build adapted to 829 × 383 and the newer build kept 974 × 450. The first stall also appeared on the guest. The repeat segment improved, though local GPU scheduling, network conditions and automatic scale make a single pair of runs directional. No physical phone measurements are implied.

### Pass overdraw and severe stalls · 18 December 2026

A device report stayed at normal adaptation level 4, 1478 × 683, 120 FPS requested. Six two-second driving windows counted 31–33 callbacks and identical render counts, with 1 ms peak simulation and 3–6 ms peak CPU submission. These data cannot distinguish GPU saturation, operating-system scheduling, power limits or another interruption. They do show that the old budget had exhausted its options. A second log at the same resolution ranged from 59 to 121 callbacks per two seconds.

The mountain sky now runs after opaque coverage and the ordered background ranges. FXAA uses explicit LOD on its single-level target and defers the four diagonal samples until a pixel passes the original contrast test. Static Foxfire Steps views on desktop Chromium/D3D11, 1449 × 669 render target, 21 draws each, at least 52 non-disjoint WebGL timer samples per view gave these medians.

| Odometer | Before | After | Triangles |
| --- | ---: | ---: | ---: |
| 5900 m | 4.00 ms | 2.88 ms | 67,651 |
| 6268 m | 4.04 ms | 2.80 ms | 74,274 |
| 6488 m | 3.69 ms | 2.71 ms | 79,489 |

This measures local GPU work. iPhone results still need a device log. Severe sustained stalls at the last normal level have two temporary resolution steps. Drawing can pace at 30 Hz even with an explicit higher ceiling. Simulation, controls and network updates continue. The ceiling reopens first after 4.5 stable seconds, then the 3D buffer recovers in steps. Only the 3D surface changes size. The HUD stays native.

Ride log v4 adds triangles, requested ceiling, reserve step, last supported GPU timer sample and the longest delay between animation timestamp and callback entry. The GPU column is null without a supported measurement. No telemetry leaves the browser on its own. Recording is opt-in and stops on copy or page exit.

### City streets and connected passes · 18 December 2026

The ride log reports 31 submissions in a two-second Asterion interval even at 960 × 444. Frame submission took at most 11 ms and the simulation at most 1 ms in that interval. Both GPU execution time and JS heap were unavailable. Separate Last Aurora samples fall to about 30 FPS with a modest submission cost. These figures do not identify a memory leak or a device power state.

- Ground and facade draws skip fragment discard when their full bounds lie inside the opaque radius. The shader skips fully covered sidewalk and street layers. The original lighting and blend bands remain.
- City tiles and mountain sections have compact bounds per 64 triangles. One indexed window per draw skips hidden ends without moving vertices or sorting faces. Projected view corners select a continuous arc on each mountain skyline. Visible ranges span the angular seam.
- The city horizon keeps a coarse list near the camera and filters that list against the actual view before publishing changed instance rows. Rotated landmark boxes bound the tall spires.

Desktop Chromium on D3D11, 896 × 414 chase view, 1449 × 669 framebuffer, Ultra under level 4 pressure with FXAA. The following are individual median GPU timer samples from fixed poses after warm-up. They compare commit 8a15fad to this change. Coordinates follow the supplied ride logs, while headings are approximate. They do not predict phone FPS.

| World position or mountain station | Triangles before → after | GPU ms before → after |
| --- | ---: | ---: |
| Helios Plaza (-280, -132) | 70,536 → 53,932 | 4.63 → 3.80 |
| Asterion (-394, -65) | 67,392 → 57,564 | 4.80 → 3.94 |
| Asterion (-596, 202) | 62,440 → 57,276 | 4.19 → 3.74 |
| Night Basilica (544, 700) | 67,926 → 59,522 | 5.74 → 4.70 |
| Last Aurora at 2,146 m | 54,915 → 37,763 | 1.92 → 2.05 |
| Last Aurora at 1,399 m | 45,905 → 41,065 | 2.04 → 1.81 |

For a visibility check, render two consecutive fixed-pose frames with the new range and horizon culling bypassed and enabled. Compare WebGL RGBA readbacks on these poses, the Glassline straight, the pass mouth, the tunnel and the top. In this ten-pose check eight frames matched exactly and two had a maximum difference of 2 and 4 out of 255 per channel. This check covers the culling paths only. No routine gameplay readback is used.

### Recovery and phone diagnostics

The 30 Hz emergency cap uses half-second windows to judge recovery. Alternating one and three refresh intervals at 60 Hz now counts as 30 FPS. The lowest two emergency resolution steps can recover with a sustained 41 or 51 FPS respectively when the original target is 60 FPS or higher. User-selected 30 FPS and battery mode keep their ceiling.

A graphics edit now preserves recent load. When a struggling device requests a higher ceiling, the next render starts at the first available adaptation step within 10% of the previous linear scale, down to the existing minimum. It tests recovery while driving. Healthy sessions still apply the new profile directly. A normal pause only resets the sampling windows.

On a 1195 × 552 CSS viewport with DPR 3 in desktop Chromium, a simulated 30 Hz load took Eco from 1315 × 607 to 956 × 442. Switching to Ultra there drew 960 × 444 on the first frame. Sustained synthetic 60 Hz input restored 3015 × 1393 and four samples. The test exercised real framebuffers, including the 3D cockpit, with synthetic timing. It does not measure phone frame rates. The motivating 50-second Violet Fang log had no peers and no changes in city block counters on the pass. It did not expose GPU timings or the graphics preset.

The canvas only receives the resolved image. Scene depth lives in the offscreen target, can be invalidated after the final 3D pass and is never sampled by bloom or the lens. Nearby solid streets render before fading tiles. In a desktop two-car test at 960 × 444, median GPU time varied by scene, from 2.99 to 2.73 ms on the Glassline straight and from 2.36 to 2.38 ms at Helios Plaza. Both used the same camera pose and effects within each pair.

**Settings → Help → Ride telemetry** remains off by default. Version 5 appends the measured sampling interval, maximum submission gap while driving, CPU HUD time, completion probes, heading, camera, remote driver count and nearest reported separation. A zero-timeout WebGL fence checks up to four submissions per second on the next animation callback. A pending fence increments `queueBusy` and is deleted immediately. The count can also include driver or browser buffering. Only a supported timer query populates `gpuMs`. In addition to 64 recent rows the log preserves one older slow driving interval, when available. Copying or leaving the page clears the recording. The game never uploads the log.

Version 6 keeps the first 42 columns and appends the active base profile, actual MSAA samples, city climb station in metres and the counts of retained and cumulatively built mountain sections. `drawIntervals`, `driveMs` and `drawLong50` measure the gaps between consecutive driving submissions. The interval ends on pause, leaving the page or switching to the menu. Use `1000 × drawIntervals / driveMs` for submission frequency when the denominator is positive. Browser callbacks can run twice as often as draws under the 30 Hz cap. The saved slow interval now uses driving time only.

Version 7 retains the first 50 columns. Each row also includes buffered radio milliseconds, iOS MP3 underruns since tuning, and the number of outgoing packets sent or skipped by the movement queue during the window. An unavailable audio measurement is null. The exported text is limited to 16 KiB including the header. The ring keeps up to 64 samples and can shed older rows to fit. A slowest sustained window and a separate longest driving gap are preserved when they fall outside that ring.

The `driving` summary covers the entire recording. It counts gaps between submitted driving frames, excluding pauses, hidden tabs and menus. Average FPS, rounded millisecond p50, p95, p99, peak and gaps of at least 50 ms come from four fixed histograms. They separate all draws, no fresh peer poses, a nearest peer within 40 m, and more distant peers. A city distance is the reported map gap. Other modes use longitudinal separation. Poses older than 1.7 seconds are excluded. The initial setting and up to eleven later adaptation changes include the measured rate when available. `paced30Ms` covers both requested and temporary 30 Hz pacing. The log contains no nicknames, group codes, station URLs or audio.

In a supplied v6 trace the final 126,834 ms of driving included 7,135 draw intervals (56.3 FPS). On Mount Lyra a 1839 × 850 to 1478 × 683 adjustment also engaged 30 Hz pacing despite 120 callbacks in the next two seconds. Auto now gives the smaller buffer two measurement windows before applying a 30 Hz cap below 38 FPS. Failed resolution increases back off to 24 and then 48 healthy windows. Sustained severe stalls retain their faster emergency path. These measurements do not identify a device temperature or a memory leak.

In a short two-browser Global check with the new log on, both desktop Chromium clients measured 59.7 FPS over about 10.7 s at 1120 × 518. The run included nearby, distant and following positions. Each client had one gap of at least 50 ms during the full sequence. A synthetic 15,999-interval recording retained the first 119 ms stall and fit in 16,241 bytes. Physical phone results require new on-device runs.

A quick trip home keeps the current pass in memory for six seconds of wall time, then drops one of at most twenty sections per menu draw. Entering a different driving mode releases the old pass. In the desktop Violet Fang check at station 1435 m, an 18-frame visit to Home used to delete 75 GL buffers and allocate 24 on return, sending 495,148 bytes through `bufferData`. With the grace period the same visit and return created and deleted zero buffers. Simulating a longer absence drained all 17 sections that had been built during the check. This change only affects scenery lifetime.

### Connected pass road

The road and rail meshes use the same local visibility tests as the surrounding mountain. Each 120 m deck has bounds for groups of 64 triangles. Its city-to-valley transform is applied to those bounds at build time, preserving the original coordinates and UVs. Fully covered sections use the existing opaque street material. A typed writer is shared across section builds and released with the pass.

At 1449 × 669 in desktop Chromium, comparing fixed WebGL readbacks with full and clipped decks gave identical RGBA pixels at eight poses, including the tunnel, summit, four Violet Fang bends and two Last Aurora bends. Violet Fang at 1333 m submitted 33,089 triangles in 24 draws versus 37,445 in 26 before. Desktop timer changes were mixed. This establishes reduced submission volume, with no phone FPS claim.

### City terrain startup and building glows

The City height lattice visits only the nonzero spans of each separable terrain curve. The height term order and double-precision accumulation are unchanged. A byte comparison after trail and gate cuts matched all 518,400 heights and 720 bends. Run `node tests/bench-city-relief.mjs ../baseline` from the candidate. In 31 alternating fresh-process Node 24 pairs, cold atlas import median CPU time was 38.49 → 22.56 ms (31/31 faster) and median elapsed time was 28.22 → 11.91 ms after loading the atlas dependencies. This measures a module setup step, not total City entry latency or device FPS.

A cold open ride polls City preparation in 6 ms CPU slices rather than draining the generator inside a single animation callback. A stage can overrun its slice; this is a bound on starting more work, not a frame-time promise. The renderer does not compile optional lobby shaders or simulate a local car before the scene is ready. Leaving the ride stops polling without scheduling another task; a late shared module can be reused by the next attempt. An already prepared scene never reads the preparation clock. The synchronous renderer fallback and lobby prewarm are still available. Run `node tests/city-cold-peer-live.mjs` with Playwright Chromium for the local Worker-backed cold join, cancellation, late response, and rejoin. Add `--direct-control` for the same foreground path using the synchronous fallback. Add `--partial-cancel` to leave after real CPU work and after WebGL pool names have been reserved; rejoining that renderer must reuse the one build and the same handles. No rendering quality or hardware FPS claim is made.

Adjacent curb faces now share two scratch rows and reuse an exact endpoint between adjoining segments. City geometry tests compare every packed position, tint and index on all 324 tiles against the independent per-face sampler. `node tests/bench-city-curbs.mjs` measures only curb packing: in 31 alternating pairs of four city-wide builds, CPU median was 78.06 → 49.67 ms (30/31 faster), and terrain queries per build fell from 219,765 to 80,865. The complete street-tile geometry was byte-identical in both facade modes, and seven City poses matched pixel-for-pixel in Chromium/SwiftShader with object omission controls. These are isolated CPU and parity measurements, not cold-entry latency or iPhone FPS.

The City terrain atlas and 1,296 region descriptors are prepared in the existing City-entry slices, not in one front-loaded call. A direct drive can still complete the exact same geometry synchronously without triggering optional menu shader preparation. In nine fresh processes driving the actual City preparation with mocked Canvas/GL, the median first callback fell from 30.82 to 9.50 ms; median peak per run was 31.40 to 16.45 ms. The median number of pumps stayed at 39. This isolates staging work; it neither reproduces nor attributes an entire phone draw gap.

Building, bridge and shop glow points share the conservative ordered lamp index. In the native Signal East A/A/B check it submitted 1,632 → 234 building glow points with the same 56 calls and 84,428 triangles. Five native scenes matched RGB exactly, including the City seam. The added index is 7,814 bytes and the exact coordinates, draw order and appearance remain unchanged. This measures submitted work under the browser test, not predicted frame time on iOS.

### Predicting street uploads

A visible street block uses a slot for positions, colours and indices. A distant block can yield its slot to the next street. The pool retains at most six idle slots totalling at most 192 KiB. Oversized allocations shrink on reuse. A block in view always takes priority over the resident target. After context loss all slots are released and active meshes recover from CPU arrays.

The renderer estimates a second camera frustum using velocity and recent camera rotation up to 1.25 seconds ahead, with a 145 m limit. Only one predicted block can upload at a time, outside frames with a visible miss or a remote model being prepared. `window.highwayReport().cityStream` reports slot reuse, in-place vertex refills and buffer capacities. The following comparison predates the index packing change.

A desktop Chromium check drove the render pose along a 1.1 km polyline through Helios Plaza and Asterion, starting at (-252, 2), turning at (-165, -39), then passing (-394, -65), (-596, 202) and (-603, 330). The camera followed a car with one simulated driver 9 m ahead. At 1317 × 609, after warm-up over 372 draws, visible cold uploads fell from 29 to 4, peak resident blocks from 60 to 49 and WebGL buffer creations from 210 to 72. Frame-by-frame submitted triangle counts produced the same rolling hash. A separate WebGL context reset check compared the uploaded positions and tints to the original arrays, including 2,631,680 bytes before the reset. A 108-frame smoke run in desktop WebKit also recycled 24 pairs with no WebGL errors. These checks cover resource use and geometry. Sustained iPhone FPS requires a phone run.

### Street geometry storage

Within each of the 324 street tiles, the writer shares vertices only when their Float32 positions, colours, finish and required texture corners match. The small hash table only selects candidates. The shader still derives face normals from position derivatives. Preserving the original index order keeps coplanar details, front and back faces and the 64-triangle visibility windows intact. The four index lanes preserve the corner convention for mapped signs.

The renderer reserves empty index buffer names on a temporary vertex array before uploading through the copy target. This honours the [WebGL 2 buffer binding rules](https://registry.khronos.org/webgl/specs/latest/2.0/). Only slots in use or the capped spare pool have data stores.

| Static city tiles | Previous | Packed |
| --- | ---: | ---: |
| Stored vertex slots | 994,304 | 590,126 |
| Position, colour and index arrays (bytes) | 16,006,400 | 12,424,928 |
| Source triangles | 497,152 | 497,152 |
| Initial active buffer capacity on the Helios route (bytes) | 2,325,312 | 1,677,308 |

The original size counts the shared index arrays once. The expanded position, colour, finish and mapped-corner stream produced the same checksum in both builds. A desktop Chromium route with one simulated car at 9 m used 372 draws at 1317 × 609. Both runs peaked at 49 resident blocks. Active moving objects varied across the runs. A separate context-loss check read back all three buffer types, matching 2,284,732 bytes before loss and all visible data on restore. Desktop WebKit completed 108 frames with 31 slot reuses and no WebGL errors. These measurements do not establish phone FPS or total memory use.

During recording, `driving.cityTilesKiB` in the v7 log reports CPU array size (`source`), active plus spare GPU buffer capacity at first draw, peak and last draw, bytes uploaded after the first observed draw and the largest upload between two draws. All values are rounded to KiB. This excludes cars, textures, mountains, driver allocation overhead and the JavaScript heap. It needs no GPU readback.

In a private Global room with two desktop Chromium clients at 1120 × 518 the log reported 59.7 and 59.5 FPS across about 10.5 seconds, including repositioning. The two tile pools peaked at 1,541 and 1,838 KiB. Peak driving gaps reached 67 ms. These figures describe a short desktop integration run.

### Frame pacing

The draw limiter estimates the refresh period from animation timestamps. It picks the refresh nearest each deadline, allows slow drift on fractional displays, and resets after a missed interval. A render skip leaves input, the fixed simulation and peer updates active.

For six seconds of synthetic 60 Hz callbacks with timestamps shifted by `1.6 sin(0.72 i) + 1.1 sin(0.29 i)` milliseconds, the 30 FPS limit previously submitted 180 frames with gaps of 17.2 to 50.7 ms. The revised limiter submitted the same 180 frames with gaps of 30.6 to 36.0 ms. The same test follows a steady stride on 59.94, 90 and 120 Hz inputs. This test isolates scheduling jitter. A browser stall that prevents a callback still delays the draw.

### Mountain entry and saved positions

Mountain programs can link while the city is loading. Geometry uses the original linear colours, with palette conversion cached per pass. The renderer prepares one 120 m section per opportunity around a saved position or along a predicted entrance. The left arch prepares the summit and the through lane prepares the tunnel. A zero-length range lets Three upload the actual geometry during an existing menu or street draw. Unfinished work falls back to the ordinary visible path. Moving the view along a crest does not select another course for the physics or other players.

In a desktop Chromium render probe at Violet Fang station 1852, building all 12 nearby sections at once took 158 ms for the first CPU submission including initial setup. With the saved position supplied and a menu frame between each preparation, the first mountain frame built zero sections and took 11.6 ms. GL buffer creations fell from 58 to 16 and static uploads on that frame fell from 938,214 to 215,812 bytes. Total work is spread across frames. Actual savings depend on how long the menu or approach remains on screen. Three simulated entrances, including a late lane change, required zero new GL buffers on the transition frame. All eight connected passes fit the conservative cold-section visibility bounds in a check of 1,742,016 positions, including lamp centres and road decks.

A quick **Summit** entry can finish the section already being assembled in the chooser, rather than throw it away and build it again. Opening a different pass still discards unfinished work. The first draw never sees a partial section. Across 160 simulated choices of pass and entry timing, the ordered finished buffers and visibility ranges were identical. Forty-eight partial same-pass entries used less CPU work; the other 112 were unchanged. In a separate interleaved CPU probe of a mid-build tap, first-frame medians changed from 5.84 to 4.85 ms (Cloud Orchard) and 2.96 to 2.51 ms (Ember Circuit), with the warmed controls essentially unchanged. Run `node --test tests/city-summit-warm.test.js` for the resume and cancellation regression. These are CPU submission measurements, not GPU or iPhone frame times.

The City chooser and an immediate **Summit** tap now share one in-progress centreline and road-profile build per pass. Closing the final preview discards incomplete work rather than keeping its staging arrays. An early tap no longer allocates a second pair of 4,801-element centreline arrays (76,816 bytes); later in preview the already written 2 m profile rows can be finished in place. In 11 pairs of fresh Node runs over ten routes, the median **sum** of CPU time to obtain all ten Summit poses was 49.53 → 31.47 ms during centreline preparation and 36.50 → 9.79 ms partway through profile assembly. Without menu preparation it was 54.55 → 54.74 ms; with completed preparation, 0.273 → 0.264 ms. All resulting road buffers and poses matched. These are isolated CPU times, not per-frame or iPhone FPS. Repeat with `node tests/ridge-road-entry-bench.mjs /path/to/old/checkout`.

Saltglass, Kestrel and Vesper use authored lookout scenery in place of procedural valley houses. Their first section skips the houses' unused roof-clearance index: 301 route samples, a 3,612-byte coordinate array and its spatial buckets. In the sliced standalone entry probe the first section took 21 generator advances instead of 28 on each of the three routes; the Ember control stayed at 37. The same change applies to an uncached connected section. Across 440 standalone and connected-cosmetic sections, 73,325,408 bytes of vertex and index data and all bounds matched the baseline. Whole-route CPU timings varied; this change reduces first-section preparation work, not the number of submitted triangles. No iPhone frame timing was measured.

Adjacent static shoulder, tunnel and bridge strips now share byte-identical position and tint endpoints. Pearl Viaduct, Violet Fang and Last Aurora also share the adjacent vertices of each decorative hoop. The expanded indexed stream, bounds and triangle order matched all 380 sampled sections (11 standalone and 8 linked routes, 20 each); 304 camera poses kept the same visible ranges. Across a full Pearl route, the static terrain buffers are 245,376 bytes smaller in standalone and 238,176 bytes smaller in City Pass. Each other route avoids at least 35,040 bytes. In a paired native Chromium touch drive on Pearl Viaduct at fixed 717 × 331 with a 30 FPS cap, cold entry uploaded 798,884 → 736,100 static bytes (−7.9%) over the same count of entry draws, with 18 draw calls and 38,176 triangles. The subsequent warm section had no static uploads in either run. This is a geometry and transfer budget, not an FPS result.

### City reef instance uploads

The City reef sends only the drawn prefix of each wraith instance matrix. Other uses of wraiths keep their existing upload path. In 1,799 simulated airborne Comet frames, wraith matrix updates fell from 1,843,200 to 535,168 bytes; total dynamic attributes fell from 15,337,690 to 14,029,658 bytes. Active GPU-input bytes, draw ranges and scene poses matched, including after WebGL attribute re-creation in the regression. This does not identify the cause of an iPhone frame gap.

### Tyre and impact effects

Tyre marks, smoke and sparks upload the attribute rows that their current draw references. A fixed-step Asterion run used about 25% fewer dynamic bytes for those effects. A separate real WebGL replay for City and Downhill drew the same visible geometry and matched 64 RGBA snapshots exactly; it exercised shrinking/regrowing effects, Eco transitions and several updates without a draw. Run `node tests/skid-prefix-native.mjs` from a checkout with the baseline revision available to repeat it. No effect is removed or reduced.

City impact bursts now upload the drawn fragment transforms and reuse the palette until the number of fragments per burst changes. In a reproducible parked-car contact, 76 visible frames transferred 342,000 → 48,000 warm bytes in High or 24,000 in Eco, with the same referenced transforms, colors and simulated collision. These are measurements of effect uploads, not global frame rate or statistics from a physical iPhone.

### Driver bodies and lamps

The local car and nearby city drivers fill depth before street surfaces. Fully visible paint and wheel programs omit the screen-door discard. On a pause or at the edge of visibility the renderer reuses a dithered variant with the same live finish, plate, vinyl and brake uniforms. A city frame with two customised drivers matched the previous shaders byte for byte in a desktop Chromium readback, including the frame after the other driver resumed. This comparison checks the image, not the mobile GPU cost.

Each rear lamp now shares a centre vertex and three rings. Across all 31 models the lamp buffers total 177,984 bytes instead of 850,176. They preserve all 8,640 nondegenerate triangles, corner colours and winding. The game loads a small subset of this catalogue at once. The figures describe geometry only and exclude driver memory overhead.

### Convoy HUD

Radar markers translate inside a track the width of the compass. They follow heading each draw without a layout read or write to `left`. Identical visibility and ping values leave the DOM alone. Car labels share the same projection layout on both road types.

In a 90-frame desktop Chromium trace with one projected peer, the stationary HUD triggered one style recalculation instead of 90. During a turn with a changing speed, boost and goal distance, layout passes fell from 90 to 45. Two Chromium clients connected through a private Global group at 1120 × 518. During three short 2.2 s windows (15 m ahead, 600 m away, 18 m behind), the p95 interval was 17.2–17.7 ms across the two views. A short desktop sample cannot establish sustained phone performance.

### First-person camera preparation

Chase and external cameras allocate neither the old 3D cabin nor the 2D dashboard at startup. When Driver is selected the menu builds the windscreen, dash and steering wheel in separate frames, draws two dials, captions and digits in four more slices, then uploads the atlas and requests shader compilation. While paused, the previous frame stays visible. During a live switch, the prior camera, input and simulation continue until geometry, dial textures and shaders are ready. A second camera command can cancel the request. An already prepared seat still switches immediately. After WebGL context restoration, the seat retains its CPU geometry and dial canvas and stages only the GPU upload and shader work again.

A cold desktop Chromium run through Settings → Camera → Driver spent 46.9 ms in the unsliced instrument drawing step. After separating the font work, one run of the same menu path measured 9.2, 9.6, 9.7 and 6.0 ms across those four calls. The largest of all eight setup calls was 15.5 ms. These are individual JavaScript wall times including possible browser stalls. They exclude later GPU completion and do not predict phone FPS. The cabin still uses four draws, 10,608 triangles and a single 1024 × 512 dial atlas. Moving numbers, needles and lights update vertex attributes without rasterizing new text. A different engine limit triggers a fresh dial.

To repeat, use a fresh browser context, record the Performance panel while selecting Driver in the menu and inspect calls to `DriverSeat.warm`. Start Highway and switch through Cockpit → 3D interior, Emerald and Classic. Check the instrument readings, steering position and the return to an unobstructed external view. The browser test in tests/driver-camera-live.mjs verifies that the first live Driver frame does not build geometry or rasterize dial text.

### Preparing cars and pass ghosts

The original panel builder grew four JavaScript arrays and converted every channel after generating a body. The new builder writes packed positions, signed normals, half-float finishes and indices while sweeping the panels. It converts a finish once per strip. The finished geometry owns exact-length copies. One shared scratch area is retained, capped at 608 KiB. Instance disposal and the two-body cache still release vehicle resources independently.

On Windows with Node 24, a cold pass through all 32 garage models took 310.05 ms before this change and 207.93 ms after it. The median for a single model was 6.97 ms and 5.21 ms respectively. The next two rounds took 200.75 and 242.67 ms before, 84.99 and 69.54 ms after. For a repeatable comparison, use a fresh process for each revision. Time a loop over `makeCar(0xff674f, 'hero', i, {})` and `car.userData.customize(0xff4b76, false, 0xffdb94, 'WORLD')` in ID order. Keep all cars alive until the end of each round, call each release function, then repeat. This measures CPU assembly only.

A byte comparison covered 169 mesh sets. It included stock models, kits 255, 0x9aa, 0xbc4 and 0xcaa on each car, three traffic and three rival requests, and three experimental vehicles. All attribute and index bytes, wing cuts and bounding spheres matched the previous implementation.

The mountain chooser and the unlocked city pass list can prepare one reference car during idle time. The second reference reuses its geometry. A delayed standings request in Chromium used to leave both paths absent after 600 ms of driving. The same check now found both clips on the clock before the response, including in the rear view. Labels are suppressed within 2.25 m of the player. A corner or a change of pace separates the trajectories without offsetting either run.

## Mountain lamp and HUD work

Mountain lamp clouds retain their authored order and one draw range. Bounds for groups of eight vertices allow the renderer to skip a fully transparent prefix or suffix, without uploading a dynamic index. The test drives 1,192 paired Saffron Ridge and Cloud Orchard camera poses across City and standalone routes, with approximately 11–13% fewer submitted lamp vertices. In 24 fixed mobile-size WebGL comparisons the RGBA values and triangle counts matched the full ranges; disabling all lamps as a control changed the image. This is measured work and visual equivalence, not a physical-phone frame-rate result.

The Nitro HUD sends the exact fill to CSS only when it changes and updates the text only at whole percentages. On the real Solo City HUD, both 120-frame coast samples went from 120 identical CSS setters and text reads to zero. A fractional change still moves the bar even if the percent stays the same. The optional GPU timer closes if submission throws and discards the latest sample with the rest of a disjoint series; ordinary gameplay does not enable that timer.

## Reusing per-update decisions

The City pass HUD samples travel direction once for the route button and its climb/return readout. The Highway, Arcade and free-drift audio read sea and lunar weights from one route-phase calculation; the banner can use the same result. Numeric parity includes cycle wraparound and the exact gates. A warmed Node microbenchmark measures the isolated joins, not the Web Audio graph or device frame rate.

Replay decodes numeric field kinds rather than classifying the same car fields at each read. Frame interpolation, binary stores, angles and City wraparound remain unchanged. Paired City four-driver snapshot runs measured 31–44% less isolated read time; neither this nor the static radar DOM count is a measured phone FPS gain.

The mountain renderer checks a conservative outer box before scanning the groups of a wholly hidden large section. On 101,688 fixed queries across all eleven City passes, frustum box checks fell from 759,721 to 520,960 without changing any visibility decision or submitted index range. In alternating warm-process runs the isolated check used a median 0.315 → 0.226 microseconds per query (median paired change −19%). It adds no GPU work; the count and timing do not measure complete frames.

Extended v8 logging no longer maintains the per-frame renderer history used only by the compact clipboard report. On a fixed 120-draw fixture both outputs were byte-identical; only the redundant City buffer reads, adaptation revision checks and duplicate renderer reports were removed. The compact clipboard report still owns its history.

## Playing in landscape

A rotation is not automatically a larger pixel budget. At equal CSS area, DPR, render profile and pressure level, the canvas pixel count is unchanged. The wider frustum can still submit more geometry. A matched stationary Violet Fang pose rendered 448,630 pixels in either orientation, but the wider view submitted 20 calls and 27,765 triangles instead of 17 and 22,374, with matching resident sections. This was an isolated software Chromium observation, not an iPhone frame-rate comparison.

City commits the perspective projection once after its pose, vibration and replay framing are final. Across 264 steps covering all eleven passes, both orientations, reverse cameras and leaving the pass lens, the camera pose, projection, inverse and frustum planes exactly matched the former sequence. Stock phone HUD layout builds collision bounds only for actual inherited controls; a stationary stock 896 × 414 City fixture fell from 73 to 49 measurements with identical positions and targets. Connected ridges also reuse the camera projection × view product for their local culling and skip building the hidden town’s planes. In 33 authored City camera views (three sectors on each of eleven routes), submitted terrain, deck, lights and sky counts and ordered ranges matched. This removes redundant CPU matrix work, not visible detail or a measured frame-time amount.

Connected City passes now prepare speculative off-camera scenery in a few existing generator slices rather than one synchronous bake. A currently visible missing piece still completes over the original path, so this is not a reduction in visible terrain or a promise to cap every frame. The rolling path uses one pending section, checks a 1 ms CPU budget between up to four slices, and shares route replacement and disposal with prewarm. One indivisible slice can exceed that target.

Standalone Downhill now shares the bounded speculative section path. In the 11-route landscape regression, already visible geometry and index ranges stay unchanged while optional sections prepare, and an immediately visible miss still builds on the original path. The pass HUD also updates its Retry, standings and ghost control states only on a board or receipt transition instead of reading their DOM properties every frame.

The live drift needle translates relative to its own rail instead of setting its layout position. The City and split component checks held the displayed degree constant and saw 60 → 0 layout updates across 60 moving needle frames in Chromium, with a maximum centre shift of 0.016 CSS px across 45 checked poses. This isolates the needle; degree changes and other HUD elements still own their own layout, and this is not a phone FPS measurement. Run `node tests/drift-needle-layout.mjs` to reproduce the component check.

### Standalone Downhill road stream

The rolling road is 241 rows × 14 vertices. While moving, a centreline lookup no longer computes a lateral rotation by zero; each row still uses its actual heading for its cross section. Repeated draws at the exact same station, route and facing reuse the existing 40,488-byte position attribute. Looking back or entering another route recomputes immediately. A different surface, including a split seat, owns its own cache. This does not change the separate City Pass deck.

Run `node tests/bench-downhill-road.mjs <baseline-checkout>` with dependencies installed in both checkouts. On cloud Node against `dea938c`, 572 poses across 11 routes, both travel directions and both look directions had identical position and UV bytes; 2,288 world point samples matched. Over 16 interleaved batches per version (3 warm-ups), moving batches measured 90.10 → 68.40 ms median and 115.80 → 80.86 ms p95. Stationary batches were 81.90 → 0.49 ms median and 98.97 → 0.74 ms p95. Each batch contains five route entries plus 750 updates, **not one frame**. Across those 750 updates, the position bytes marked for re-upload stayed at 30,366,000 while moving and fell from 30,366,000 to zero at rest. These are isolated road CPU and attribute-dirtiness measurements, not end-to-end frame time or iPhone FPS.

### Wide iPhone Downhill adaptation

On an iPhone in a wide viewport (at least 730 CSS pixels wide and aspect ratio 1.55), Downhill with both Auto frame rate and Adaptive Quality can try one additional render-scale step after the normal reserve is exhausted. It can trigger after two measurement windows below 38 submitted FPS, including a sustained 33–37 FPS window that previously could never reach this last step. Sustained severe stalls may reach that same single step sooner, based on the existing clipped frame-pressure threshold; one long callback is not enough. It then measures the smaller surface before considering the separate below-29 FPS emergency pacing rule. The extra step uses 86% of the previous linear scale, with a 0.68 CSS-pixel floor, so it can remove up to about 26% of the scene render-target pixels; it does not change the camera field of view, HUD, physics, or manual settings. A sustained recovery, not a single good frame, restores sharpness. Ride window FPS, external callback delay and hardware GPU time are distinct: a smaller target does not prove a phone FPS increase.

A capped City ride can enter a pass while its own render reserve is still unused. The handoff clears the incomplete cadence probe and severe-stall pressure measured in City; those samples must not spend the pass's last smaller surface while it is still capped. If a fresh window in the wide pass cannot sustain the cap (below 27.5 submitted frames/s), Auto remeasures the remaining smaller surfaces; healthy pacing or an exhausted floor remains undisturbed. To reproduce the handoff with simulated timing through the real City map, run `node tests/wide-pass-relief.mjs --city-handoff`. The fixture also rotates the live ride back into portrait and verifies the extra wide-only reduction is removed. The City landscape publish job requires this transition in addition to the natural drives. Only the policy's cadence input is simulated; the route entry, framebuffers and orientation change run in a real browser.

### Near-30 Hz callback delivery

On a phone pass the emergency Auto pacer is a ceiling for surplus callbacks, not a second filter for a browser already delivering about 30 callbacks per second. Alternating fast and slow half-seconds can hide that condition from a test of two consecutive slow windows. The pacer also considers time-weighted neighbouring pairs; three consecutive qualifying pairs are required, so one late callback alone cannot activate it. The explicit 30 FPS option still uses its deadline, and the automatic guard disengages after sustained fast delivery.

A deterministic refresh-skip fixture in `tests/frame-budget.test.js` supplies 826 callbacks over 27.45 seconds. With the same arrivals, the automatic guard changes the number of submitted draws from 715 to 819; the initial warm-up is included in that count. This is a simulated deadline comparison, not a change in hardware frame rate or evidence of GPU saturation.

Ordinary mobile driving now uses the same scarce-callback guard. On an identical synthetic stream of 1,800 callbacks over 52.50 seconds, the flat City/Highway policy with resolution locked now submits all 1,800 draws instead of 1,618 and inserts no draw gaps of at least 50 ms instead of 49. Smaller pass-only surfaces remain pass-only. Adaptive graphics can still lower the render surface under severe pressure with 30, 60 or 120 FPS explicitly selected, but only FPS Auto can introduce a 30 FPS cap. These are policy tests, not measurements on a phone.

### Audio clock, live radio and wet landscape work

A background transition now cancels the continuous engine, intake, boost and modulation sources at the current audio time, as well as closing their output gates. A scheduled fade may not finish before iOS suspends the audio clock. In a native Chromium OfflineAudioContext A/B with a ZXC engine running before an immediate paused return (`tests/audio-resume-tail.mjs`), the pre-hide PCM RMS was unchanged (0.1490); the first 95 ms of paused return went from RMS 0.0191 to 0. When driving starts again, normal engine sound returns even at exactly the old RPM. This checks the synthesized PCM and page policy, not the physical device's OS interruption or speakers.

The radio worker directly copies decoded stereo samples when its source and output rates match and the carried phase is integral. A mismatched rate or fractional phase still follows the original cubic; ordinary block boundaries and abrupt rate changes match the reference at every sample (`tests/radio-resample-fast.test.js`). Real stereo MP3/WASM checks produced byte-identical samples at 44.1 and 48 kHz with the same and different input rates. With both versions reusing transferred buffers, `node tests/bench-radio-resample.mjs <baseline> <candidate> <local stereo MP3>` measured 24 warmed blocks in Chromium workers: a 44.1-kHz source into 44.1-kHz output used median 78.9 → 57.5 ms; 48-kHz output from that source was 110.9 → 107.5 ms. The latter remains on the original interpolation path. These are isolated worker times (~8.9/8.2 seconds of decoded radio respectively), not phone frame timings.

In stock Auto iOS landscape, a sustained rainy street or Highway ride can try the existing last wide render reserve before emergency pacing, with a policy test of 717 × 331 → 616 × 285 after sustained 25-FPS pressure. Merely starting rain, a single delayed callback, portrait, a manual profile or Ultra do not trigger this additional step. The dry road does not inherit a departed pass's reserve. The Highway sky shader also skips the completely invisible half of the sky at the fully surface/submerged endpoints while retaining the crossfade. In the compact real Chromium 448 × 207 wet Highway view it avoided four texture samples on each of 18,650 exposed sky pixels, and nine matched frame comparisons had zero changed pixels. Neither count is a measured Apple GPU duration.

On City streets, the moving fog bank has zero contribution within six metres and the lower bank is identically zero above 33 metres relative to the camera. The distant tint is also fully replaced by static haze. A real City/Glassline Ultra/FXAA A/B (`tests/city-rain-veil-work.mjs`, 448 × 207 framebuffer) counted 25,826 unnecessary sine evaluations on visible Chase pixels and 64,481 in the bonnet view. Removing those exact-zero paths gave byte-identical rendered images for both views and the dry control, with no change to the requested quality. This is pixel-derived work, not a measured hardware frame duration.

### Rewind and chase continuity

Standalone Downhill and legacy Drift used to retain the post-rewind invulnerability phase indefinitely. Their presentation interpreted the shield as a damage blink, so an intact car could remain invisible until Recover. The duration now expires, and deliberate repositioning is visually distinct from a collision flash. In `tests/rewind-car-mobile.mjs`, a real mobile touch release on Foxfire Steps submitted the exterior mesh in 0/54 subsequent frames before the fix and 54/54 afterward, while 216 simulation ticks ran and no second warp or Reset occurred.

The connected-pass chase mount now changes the direction of its road blend only while that blend is zero, holds its actual takeoff bearing rather than a spinning chassis, and bounds the rendered yaw while reacquiring the road. At 60 Hz on a matched Foxfire spin, the largest single-frame turn fell from 128.73° to 0.90° in the air; the maximum ground U-turn step fell from 119.38° to 3.44°. In-flight viewport rotation preserves the bearing; explicit teleports, room changes and camera changes still cut. These are matched route/rig samples, not a hardware FPS claim.

### Abyss Choir and long-session allocation work (25 December)

The translucent underwater shafts already fade to zero strength at 147 m.
Restrict their index submission to a conservative range of original quads
whose vertices could still contribute; preserve wrap, vertex IDs, order,
sway, reflection and graphics settings. At 18 fixed WebGL camera poses
(`node tests/city-reef-shaft-pixels.mjs`), 2,448 → 860 shaft triangles
were submitted (64.9% fewer). All 1,244,160 RGBA pixels matched, including
279,365 lit pixels, with no GL error. The vertex-window regression covers
1,489 camera positions, altitude, seam and Eco controls.

Three consumes and clears partial update ranges synchronously. Each
attribute now owns its range descriptor instead of allocating a fresh
object for each upload; no descriptors are shared across attributes.
A five-minute-equivalent 60 Hz scripted City camera flight through the
real street-prop renderer
(`node tests/bench-city-range-allocation.mjs <baseline-checkout>`)
produced 210,460 identical ranges and 25,167,252 identical payload bytes;
distinct descriptor objects fell from 210,460 to 57. This is measured
allocation churn, neither a hardware FPS prediction nor evidence of an
iOS system-memory leak. No change to scenery or draw distance. The new
world-space recovery sprite adds one shared texture and one draw per
visible active car, with no additional draws outside its short pulse.

### Lossless iOS rotation and City skyline submission

The mobile renderer now coalesces layout resize notifications until the next
animation frame. During a real size change it retires the previous lens
framebuffers before requesting the new drawing surface, and shrinks the
height first if writing width before height would temporarily exceed both
the old and the final pixel area. This preserves the final resolution,
quality, anti-aliasing and manual adaptive-quality lock. Repeated identical
dimensions require no canvas writes. A layout whose width and height are
both intermediate does not get its own allocation when the final layout
already arrives before the next paint.

The motivating iPhone trace contained a portrait-to-landscape transition
with drawing-buffer requests of 1393×3015, 2102×1998 and 2999×1400.
Writing width before height could temporarily request 6,337,530 pixels
instead of the selected approximately 4,200,000; a direct portrait-to-
landscape transition could request 9,041,985. These are requested pixel
counts, not measurements of actual driver allocations. The same trace
contained prolonged low callback cadence and a 3.625-second gap; its GPU
timing was not enabled, so neither the original cause nor the phone's
thermal state is established. Reproduce the allocation boundary in the
packaged game with `node tests/ios-rotation-surface-live.mjs --fxaa` and
the default MSAA run. They check actual WebGL viewport and buffer sizes,
target retirement and the absence of unnecessary resize writes rather
than measuring physical iPhone FPS.

The distant City silhouette now rejects a whole building box only when
even the nearest point of its unshrunk horizontal footprint is beyond the
shader's dissolve range plus a 5 cm guard. The detailed city, fade band,
lighting and shadows are unchanged. Over 600 fixed poses this skipped
7,758 of 49,850 distant-box submissions (15.56% of that layer, not total
game work). Six paired WebGL frames including 3014×1393 matched all
5,331,108 pixels exactly. The reference test
`node tests/city-skyline-shell-render.mjs` requires the original Git blob
`31dc8dc9fe9ac8eca9b83c3cb7aac9f751444462`; the portable geometry tests
run in ordinary CI. These changes do not guarantee elimination of
physical-device stalls.
