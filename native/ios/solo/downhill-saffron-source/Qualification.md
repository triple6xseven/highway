# Original Downhill coverage audit and Saffron Ridge source-only native ride

This lane does not alter any City or Tidal owner, actual product menu, app, direct iOS port, binary, asset catalogue, game save, or network state. No product activation or IPA. The input is exact Build60 combined graph edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34 (345 Swift leaves) and the original source revision 2bb35b1ea71b80acae63d5effbf8e616adc08274, src tree bdbde5d7dbbece7035d350a02891de8e59e17daf. That original src tree is also the current Ashley branch src tree as independently inspected, and the same original pin used by the actual Native Canyon physics. Original mountain contract, menu, route geometry and physics-version blobs are preserved; no external source or fabricated track is used.

## Actual inventory and present runtime offers

The original Web "Downhill" action opens Mountain Passes with both directions and calls the existing quickDrive(-4) route mode. All 17 original authored routes have immutable index, route ID, layout version, replay/pose IDs and both directions, for 34 direction choices. First eight are shared-capable in Web; remaining nine explicitly local-only. Mountain Trials' Free practice/attack/slide are distinct choices, not extra native offers.

| Index | ID | Original route | Layout |
|---:|---|---|---:|
| 0 | canyon | Midnight Touge | 1 |
| 1 | ridge1 | Saffron Ridge | 1 |
| 2 | ridge2 | Foxfire Steps | 1 |
| 3 | ridge3 | Pearl Viaduct | 1 |
| 4 | ridge4 | Violet Fang | 1 |
| 5 | ridge5 | Cloud Orchard | 1 |
| 6 | ridge6 | Ember Circuit | 1 |
| 7 | ridge7 | Last Aurora | 1 |
| 8 | ridge8 | Saltglass Causeway | 2 |
| 9 | ridge9 | Kestrel Shelf | 2 |
| 10 | ridge10 | Vesper Relay | 2 |
| 11 | ridge11 | Sunline FM | 2 |
| 12 | ridge12 | Lantern Rest | 2 |
| 13 | ridge13 | Black Sun | 2 |
| 14 | ridge14 | Orbital Descent | 2 |
| 15 | ridge15 | Eclipse Cathedral | 3 |
| 16 | ridge16 | Bassline Highway | 2 |

The actual native source menu knows all those 34 immutable choices and their stable IDs (e.g. downhill/1/layout1/1 vs downhill/1/layout1/-1), but names/cards are not runtime access. The exact combined Build60 publication and launch gate, compiled with its existing two relevant feature flags, offered only:

- city
- city/expanded-preview
- city/tidal-preview
- downhill/0/layout1/1

Only original Midnight Touge downhill is offered, restricted offline stock ZXC31 Sport/clear. Tidal Switchyard is our new authored experimental route, not one of the original 17. All other 33 directional choices, including Saffron and Canyon uphill, are refused before any lower Stage allocation. The actual original donor ZxcSlice resource is authenticated as Canyon index0/layout1/dir1, and the unmodified NativeSoloCanyonPracticeAsset matcher accepts it; no Saffron alias. A forged Canyon offer for Saffron fails actual validation. The test only requests a pure preparation intent for the original Canyon lease, never constructs a product Stage or reports a device session.

## Why Saffron Ridge first

It ties with the other seven original layout1 roads on existing source support: all use legacy unbanked/non-divided analytic horizontal bearing/curvature and shared 139.2m drop/crest profile over 2.4km, original half width 6.4m and original shared tunnel/bridge/lookout intervals. Saffron is the first missing original authored route and preserves the same original stock ruleset. It is not a copy of Canyon geometry: its 25 heading knots, original source curve and lap endpoint differ. Maximum measured absolute curvature 0.0218181818. End point (124.7631620864512, -139.20000000000002, -1887.282538577434) versus Canyon's different authentic endpoint. Later designs and banked/divided roads require their own source-specific geometry and contact qualifications.

### Complete original geometry, actual native source route

The isolated SaffronPassRoute nominal type reuses the already-qualified exact Canyon analytical *equations*, but no Canyon route data. The original JS mountainSampler(1)/tougeCourse(1,1) and authored knots/crests generate the full separate 4,801-row half-metre integration table from the exact source. Raw table SHA ccf5352aa282e75103ba65fc42a1a888afb44a5e8a2daedae092508c624db435. Source pinned generated Swift SHA ae0816ecb39fc793e89591aa0b0e5273ac12f3ca1ffcc2c28a57fa00a2195927. Native independently samples the authenticated Saffron route and its own centerline; the original Canyon type is separately compiled only for the explicit distinct-coordinate negative.

Actual Swift results:
- 4,801 centerline rows, x/z Float64 words bit-exact.
- 10,459 context/heading/curvature/grade/vertical/surface-normal/corridor/world-coordinate probes including knots, crests, interior edges, negative translations, finish/laps, large domain edges and deterministic interior samples. Original shared grade/height/vertical fields match Canyon exactly on all probes while 10,143 world positions differ. Native largest geometry absolute numerical residual ~1.42e-14.
- All 1,201 original two-metre render-reference rows across the full 2.4km and their center/left/right 10,809 Float32 coordinate words bit-exact. These are native numeric road-source rows, **not** a GPU mesh/image or full scenery render.
- Actual sampler refuses other route indices, future/old layout/version, reverse/uphill, unsupported driver modes, malformed/nonfinite samples. No route0 fallback, no substituted coordinates.

### Actual bounded native mechanical ride

Four independent original stock ZXC31 Sport/clear practice traces start from the real original Drift + startPass(index1), feed normal input commands at 120 Hz, and record actual typed original physics. One instrumented original and an untouched original twin consume identical commands each tick; actual full state, player/judge/score equality proves the observation doesn't change source behavior. The clear control sequence follows the authored Saffron curvature, not supplied position snapshots. The original replay tape contains expected observations only; the isolated native GroundedSaffronRide privately owns its exact Saffron route and typed rail handler, with the original selected Build60 drivetrain, tires, assists, chassis, contact and state-transition math unchanged. Its isolated session copy swaps only typed route/rail dependencies; source route/rail identity and width are explicit. It cannot fall back to Canyon and does not permit unqualified reverse, flight, other drivers, weather, event, online or other route layouts.

| Real grounded witness | Result |
|---|---|
| Clear cruise | 3,600 committed ticks, 506.56307593917563 m, zero counted rail hits |
| Deliberate original rail scrape/release | 960 committed ticks, 123 actual contacts (88 left, 35 right), 3 counted hits, 120 cooldown contacts, 709 post-hit continuations |
| Reverse refusal | actual original attempted reverse, prior state unchanged, stop latched |
| Crest flight refusal | actual original attempted takeoff, prior state unchanged, stop latched |

Across 5,401 original commands (including 12 waiting and 2 actual unsupported attempts), 5,387 actual committed native grounded ticks and all 5,401 same-own-route world positions were checked. **561,593 numeric state/receipt/projection leaves** compared (plus exact typed counters, booleans, enum and optional decisions), largest absolute difference 2.091837814077735e-11 on front tire lateral force. No scoring/ranking grant; no source award change in these bounded traces. Real body motion, rail correction and cooldown history are compared at each tick, not merely finish position. Both unsupported source branches are refused before any publication and later otherwise-valid inputs cannot skip the stopped attempt. This does not claim whole-course gameplay: geometry covers all 2.4km but the longest qualified clear mechanical run is 506.56m.

## Actual missing runtime handoff, before any offer appears

The private mechanics/route proof cannot be published as a new offer. Existing NativeSoloLaunchSnapshot.restrictedCanyonPractice and NativeSoloEditionMenuPublication.admit explicitly require index0/layout1/downhill; NativeModeSwitchOwner.lease identifies a whole family, not a pass. Canyon Mode asks NativeSoloCanyonPracticeAsset.matches and selects the bundled ZxcSlice (actual old Canyon). GroundedRideFrameAdapter hardcodes CanyonPassRoute; CanyonFullRibbonData requires Canyon's exact translated lap endpoint; CanyonFullSceneryAsset/GroundedFullSceneProjection use original Canyon typed resource manifests. There is no authorized Saffron scene, drawable, input or presentation owner yet.

Next work should carry an exact sealed route identity through single existing family/lease, prepare actual Saffron resources and route selector under that identity, and retain strict denial of mismatched older layouts/directions and resource substitution. Export actual Saffron source scenery from the real original Three scenery route selector; use the existing pinned original scenery/coverage pipeline (renderer/scenery/export-canyon.mjs and full/export-canyon-full.mjs) to produce authentic route1 sky/palette/roadside meshes, not a reused Canyon scene. Then qualify the new original route ribbon's three translated laps and windows with the source route's true endpoint, actual camera/render visibility and original source materials, Apple SDK/Metal, real drawable and owner retirement. Do not silently use the existing Canyon bundle or alter City/Tidal. Only after these stage-specific gates may a new product offer be considered. Actual user device visuals, FPS/thermal and full downhill journey remain unconfirmed.

## Reproduce

Node 24.24.0, Python 3, Swift on Linux host. Exact source data and both private native source/ride test graphs are generated into a fresh output directory by pinned recipes. All geometry/ride witnesses have source and output SHA checks; no large generated oracle is checked into the app. Actual menu/asset proof uses the unchanged authentic Build58 donor ZxcSlice bytes retained by Build60, SHA 2837cea56363814d3c4a0988c2cc4f059e2c109c5ff3ce3561cc3963c631b467.

    SWIFTC=swiftc bash check.sh SOURCE_OWNER_REPO EXACT_BUILD60_COMBINED_GRAPH AUTHENTIC_ZXCSLICE_JSON FRESH_OUTPUT

Actual Apple/device/package and new runtime activation remain out of scope.
