# Midnight Touge

In free practice, **R** or **D-pad Down** restarts the current direction and resets both scored runs. **X** or **Circle** recovers on the road and leaves the clock running. See [Driving controls](INPUT-SYSTEM.md#restarting-a-mountain-run) for shared-screen bindings and city start rules.

## Route and coordinates

The [course](../src/touge-track.js) is a 2,400 m open pass. Station is horizontal centreline arc length. Right is positive lateral offset. The downhill heading is clockwise from negative Z. Increasing a positive heading turns the car to the right. A centreline point has tangent (sin θ, −cos θ) and lateral vector (cos θ, sin θ). Positive Y points up. Uphill evaluates the same route at 2400 − s, reverses curvature and grade, and adds π to heading.

A cubic interpolation between authored heading knots has a continuous first derivative. Curvature is its derivative. Five tight reversals exceed 150°. The sharpest radius is about 29.37 m. The 10.4 m wide driveable surface and its rotated vehicle bounds fit inside that radius. A 2 m sweep across the course and its endpoints found the nearest pair of samples more than 50 m apart along the road at 45.9 m horizontal separation. No junctions or backward travel are supported.

The elevation profile drops 139.2 m with three superimposed sine waves. Peak absolute grade is about 9.9%. Elevation, first and second derivatives feed camera pitch, gravity and tyre loading. A 0.5 m midpoint-integrated lookup table stores the centreline. The renderer translates and rotates vertices into the current tangent frame. The route can extend indefinitely in practice by translating the existing geometry by its endpoint vector.

## Stable route contract

[Mountain IDs](../src/mountain-contract.js) define which route a saved result, City pose, replay or server request refers to. Entries keep their IDs when new roads are added. Eleven of fifteen use native City pass poses; Orbital Descent additionally has a City ring and map shortcut to its standalone practice drive. **City Map → Passes → Solo Downhill** opens Sunline FM, Lantern Rest and Black Sun in standalone practice and keeps a parking return. The original eight still own the standalone multiplayer slots; the records service supports all starts. City and standalone starts remain distinct even when they use identical road geometry.

City centreline preparation takes an explicit route sampler. Deferred work may yield between chunks without depending on the route selected in a separate menu or by a peer. Standalone visuals still use the selected-course facade. `node --test tests/mountain-contract.test.js` covers interleaved road generation, exact wire IDs and the difference between City passes and the hangar vehicle codes.

## Scene budget

Twenty sections of 120 m each are created on demand. A visible section contains one coloured scenery mesh and one lamp batch. Only nearby sections are enabled. The six newest standalone routes also show a separate, low-detail horizon batch. It does not extend the detailed terrain streaming window or add colliders. The moon, sky and distant forms turn with the mountain frame. Existing worlds stay available and their scenery updates stop during a mountain run. The same renderer, asphalt texture, cars and cockpit remain in use.

A desktop Chromium sweep in an 850 × 420 viewport with high quality and the Veloce showed 18–24 submissions and 45,454–71,999 primitives reported as triangles by Three.js in the sampled chase views. The count of geometries reached 50 and stayed there on the return route. These are sample counts, not phone frame-rate measurements.

## Time and records

Practice permits saved Sport or Pro tuning. Time Attack and Drift Challenge use the selected car's stock Sport configuration and default steering assists. Timed input begins at the first positive throttle or nitro command. A run over six minutes, an unexplained discontinuity or a single render interruption over 0.5 seconds is ineligible for a record. Practice and timed events leave existing solo checkpoints intact.

Version 2 resolves the contact patch of a rounded body against each guardrail. Lateral impact velocity includes rotation relative to the road. The normal impulse depends on the axle lever arm and yaw inertia, and the sliding impulse cannot exceed 22% of it. Both alter velocity and yaw rate. A sustained scrape counts once. The camera responds through two damped springs. Its motion never changes the contact force. Version 1 times remain in the previous storage namespace. A matched version is required for input ghosts and for the paired simulation.

A time is the finishing tick count divided by 120 plus two seconds per rail impact. Each tick records exactly five bytes for steering, gas, brake, handbrake and nitro. The time trial actually consumes those quantized controls. Storage is bounded to 216,000 input bytes per run before base64 encoding. Other modes never allocate this input buffer. Direction, track, ghost, physics, tuning, scoring and conditions versions accompany each ghost.

A new best is re-simulated from rest before storage and checked on load. The verifier checks the first crossing of the finish, hit count, shape, checksum and version. The cyan chase car runs a second simulation from those same controls. An edited client can fabricate a run. Local records are for friends and personal competition. There is no global authority.

## Reproduce

Run `node --test tests/touge.test.js` for rails, geometry, reversal, slope derivatives, long-distance precision, ten clean runs, rider penalties, invalid input logs and replay agreement. Use `npm run build` and `npm run preview -- --port 5183`, then `node tests/pass.mjs` or `node tests/pass.mjs http://127.0.0.1:5183/ webkit`.

The browser test steers with one captured pointer at an accelerated test cadence. It uses live telemetry and a map of the upcoming curvature. It must finish with zero hits, save a verified best, load a ghost, start uphill in the cockpit and return to Classic Drift. Its synthetic cadence tests integration, not real-time performance or how a driver learns the road.

## Three rebuilt layouts

The three additional routes have their own bend stations, height profile and distinct sector schedule; they no longer inherit the original tunnel and bridge stations.

- **Saltglass Causeway** is the low descent: pale salt pans, clarifier sails, wind pumps and the long viaduct around the tidal basin. Its broad bends reward keeping speed rather than digging the car into every corner.
- **Kestrel Shelf** is the alpine one: a deeper fall, successive switchbacks under ice formations and avalanche frames.
- **Vesper Relay** passes through the signal bunker, opens onto the mechanical receivers, dipoles and elevated crossing, then tightens into a late series of bends.

They are discoverable from Chertogi Goroda and selectable from **Downhill**. Keep the route ID/discovery; use a different record layout for a different physical course. The original eight routes and their existing record keys are unchanged. Standalone and City records, uphill and downhill, and old and rebuilt layouts remain separate. Choose Global before an eligible finish on any course to publish it; Solo and LAN results remain in **Local**. On a timed solo pass, ReflexCore drives its own race with physical input and timing lines. Its verified recordings compete in Global and eligible Standard class standings. Time and drift are ranked independently; a player keeps #1 on ties.

To repeat the 12 controlled finish runs, use `node tests/redesign-six-receipt.mjs`: each route in both directions in both City and solo. To compare to a pre-redesign checkout, run the script with that checkout's path and save its stdout as JSON, then pass the JSON path after the candidate checkout. The eight older profiles must match exactly. Competitive times from version 1 of the three rebuilt courses are available under **Records → Previous layout** and are not compared to the new layout. Parked v1 cars on those roads resume at the same entrance. City co-drivers must use the same release. The world standings only compare runs on the same current layout.


## Sunline FM, Lantern Rest and Black Sun

Find all three in **Downhill** or **City Map → Passes → Solo Downhill**. They have no physical City entrances. Each has separate solo
records in either direction and works on the same road in Split Screen.
None consumes a City pose / 4-bit City replay slot or a world board ID.

- **Sunline FM** is a built-up vaporwave coast, not a road suspended in a
  gradient. A 17.8 m four-lane road links a broadcast district, stepped
  seawalls, coloured terraces, geometric cuttings and a marina. Look for
  analogue sign lettering, a cassette sculpture at Afterimage and a terraced coast against the striped sun.
  The original contact surface and layout-2 records still apply.
- **Lantern Rest** uses close trunks, rooted undergrowth, a pump shelter at
  the opening and quiet wooden buildings along a flooded forest. Clear
  breaks between unlit cypresses and footwalks reveal a tarn with reeds and moored skiffs.
  The locally lit roadway and headlight spill are unchanged. Water remains
  level across streaming sections and road geometry is unchanged.
- **Black Sun** is a remote, 155 m descent through a volcanic caldera on a
  narrower, two-lane road. Obsidian pavement reflects a cool violet sheen.
  Jagged basalt marks the rim and a tightening dog-leg; a rock-cut gallery
  opens onto an ash bed and a solitary observatory. A dark eclipse with a hot
  corona, the dusty Milky Way, two moons and one ringed planet sit at sky
  depth. The dark pavement and cool rails leave silver markings and warm
  approach lights readable.

All three have 2.4 km timed ribbons. Their roadside art uses the existing
120 m opaque mesh and emissive-point batches. The release workflow drives
15 standalone entries and 11 native City Summit entrances separately. The Orbital Descent map shortcut has its own check. For a closer check
of these three roads in Chromium, build first and run:

```sh
node tests/landscape-downhill-matrix.mjs --modes=standalone --routes=11,12,13 --width=896 --height=414 --dpr=2 --quality=ultra --effects=full
```

## Orbital Descent

Orbital Descent (`ridge14`, index 14) is an ordinary 2.4 km timed mountain road in the Downhill picker, with local records. The road is continuous and supports the usual directions, car, camera, pause and retry; it is not a platforming mode. [City Map → Passes](CITY.md#orbital-descent) is an alternate launcher for the same standalone downhill road, not a new City pose or multiplayer route. Old `#ride/downhill/orbital-gauntlet` bookmarks select the new Downhill card without starting a drive.

The road is the service viaduct from the Helios elevator to the collector ring. Earth's rose-coloured evening rim meets deep indigo, with mint and warm amber accents marking the machinery. The white lane guides keep their contrast against the violet steel deck. The lookout tram, the freight loader and four distant facilities add depth beyond the deck without adding any drivable lanes. Curved steel spines tie the banked deck back to the docking and transfer trusses, not to an invisible floor. The Launch Tether gives way to exposed solar arrays, an open Earthfall, ceramic habitat modules and a final return along the Earth's terminator. Curves roll from one side to the other continuously, not as jumps or upside-down loops.

The handling change is scoped to this route. The wheels follow the banked surface; its slope and additional grip affect the car, but neither steer nor take control away from the driver. This is layout 2: new times and ghosts use a separate key. Layout 1's local leaderboard is available under **Records → Previous layout** and is not mixed with the new results.

For evening-art comparisons, `node tests/orbital-evening-frames.mjs --root=/path/to/baseline --out=/tmp/orbital-before`
captures fixed cameras. Repeat from the candidate with
`--reference=/tmp/orbital-before` to check frame differences and resource counts.
`node tests/orbital-evening-parity.mjs /path/to/baseline /path/to/candidate` compares
road samples, record paths and live input replays without contacting the records server.

## Downhill performance checks

`node tests/bench-downhill-curvature.mjs /path/to/baseline` compares the
number of turn-span searches across all 15 routes and both directions, and
times a separate, uninstrumented CPU loop. It does not measure phone FPS.
The contact sampler shares its turn span with curvature, not with the
renderer: exact seams and seeks still use the authored interval lookup.
