# Ride diagnostics protocol

The recorder is off by default. It records only after **Record extended log** and sends only after **Stop recording** followed by **Send ride log**. Stop/discard never sends, retries retain the original random receipt, and the authenticated inbox retains five complete rides. No raw device identifiers, names, chat, input text, key codes, touch coordinates, screenshots, IP values or audio are added by v9.

The inbox admits only the exact GitHub Pages and bundled iOS (`capacitor://localhost`) request origins. It does not accept opaque origins or expose a client-side read endpoint. Deploy the changed Worker with its existing RIDES storage binding unchanged; an IPA alone cannot update this policy. Bundle the imports from `format.js` and `src/link/origins.js` when deploying.

The inbox accepts v8 and v9 concurrently so cached PWA builds can finish existing recordings. Both use three ASCII NDJSON lines (`[version, receipt, build, summary]`, numeric windows, numeric worst spikes). All v8 positions remain unchanged. `format.js` defines each schema; the existing D1 table stores its actual version. No migration or destructive reset is required.

## v9 additions

- Once per second: CSS layout orientation and viewport, actual renderer CSS viewport, visual viewport/zoom, screen orientation when exposed, current DPR, requested and effective AA, adaptive lock, actual profile/PC tier, saved resolution, active PC/effect bitsets and camera FOV. Unknown values are null, not guesses. Existing viewport, framebuffer, resource, CPU, network, weather and cadence columns remain.
- Input liveness: counts of pointer down/up/cancel/lost capture, focus/blur, visibility/visual resize; current effective control mode and held-contact counts, drag/wheel, manual input and Gas Lock flags, throttle/brake signals. No input event contents are stored. Event counts include menus during the recording; phase and timing context distinguish those windows.
- Timing: totals and maximum wall-clock duration for each of the 18 existing frame checkpoints, draw/skip/other callback counts, HUD reflow/viewport resize count/total/maximum. Sampling and geometry-build costs are attributed separately. This does not claim GPU time or CPU ownership within a checkpoint. GPU timer/fence probing remains explicit and optional.
- Worst spikes: actual layout orientation and rendering state at the worst draw rather than at the end of the window, plus prior/current/largest-skipped callback checkpoint durations when the spike matches one of the 32 retained stage spans. Other stage details remain null. The 256 worst per-window spikes retain the previous timing evidence.

Storage is fixed-sized in each active recording. No high-frequency JSON serialization, synchronous GPU probes by default, raw event buffers or persistent per-frame history. The byte limit remains 1,450,000; v9 reserves worst-case spike space and stops safely before it can exceed the server limit. On-demand private analysis: `node scripts/ride-summary.mjs <local D1 export or NDJSON>`. Historical data remains decodable; v8 format is never silently relabelled.
