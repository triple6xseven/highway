# Native Solo records (existing Swift/Metal Native Lab)

This is the local data, reducer, replay-validation and UIKit presentation lane.
No extra app, online service, cloud ranking, telemetry, transport, Metal
renderer, physics integrator or event-owner changes. Stable source identities
are generated from Ashley `b1e2716` original JS: 17 passes (current and previous
layout numbers), 33 actual driven-car keys (including historic **Skyfin** /
current Bingo label), 54 City activity discoveries and 11 City event-card IDs.

## What is separate

- **Practice PB:** the original `pass-run.js` station watermark, fractional
  start/finish tick timing, grip/slip/contact/chain judge, weather and reset
  checks. Standard (Sport/Pro/legacy Downhill) vs Adrenaline, standalone vs
  City, ascent vs descent, route and layout independently identify boards.
  Noobies, nonstandard setups and unqualified/nonlocal owners are not eligible.
  Time and drift are independently ranked (32 rows each; strict best wins,
  ties do not replace). One driver may have separate car/time/drift runs.
- **City local:** original last attempt per driver, even slower than their
  best, separately scoped Standard/Adrenaline/Noobies. Typed event-to-card
  mapping (speed/timer/drift/jump), measured free-drive Flow/Flight, and
  independent lifetime highest local flight. Discovery stamps shared across
  divisions. No event completion inferred by the storage layer.
- **Time Attack:** original stock Sport fixed-assist 120 Hz, 43,200-tick limit,
  input recording format, published FNV, bounded input ranges, actual model and
  ruleset, two-second-per-hit penalty (240 ticks). Native per-route scope is
  explicit, including the first eight original routes, whose historic web key
  lacked the index. A candidate is NOT a checked time. See replay audit below.
- **Drift Challenge:** event-owner completion/invalidity, fixed-stock context,
  6-minute limit and original score range; separate candidate from practice
  drift PB and Time Attack. This module does not calculate the event's total.
- **Archived PB:** old-layout key separate/read-only. Supply old per-weather
  rows explicitly to `previousWeatherView`; merge by original driver identity,
  preserve independent PBs, never mutate an archive or attach its old film to
  current geometry. No silent whole-profile import.

## Integration seams

The existing local game controller should create a fresh
`NativeSoloPassJudge(board:at:eligibleOwner:armedByRealStart:)` on its real
timed approach. Only pass qualified local physics samples on fixed 120 Hz
ticks (not rendered frames). Station is from the intended start; standalone
station within lap, City ascent = climb − 128, City descent = 2528 − climb.
After a real lateral-only recovery call `recover(at:)` with same simulation
time, same route state and less than 2.5 cm longitudinal change. Call
`invalidate()` on actual owner/route/warp/lifecycle loss. Re-arm a new judge
only when actual real start/turn/lap supports it. A finish receipt is local
reducer output, not proof of honest inputs. The app must independently
qualify the physical owner and reject Nitro Lab/online/noneligible modes.

On real finish use `NativeSoloRecordStore(directory:)` (same app-local private
directory). `finish(receipt,nickname:film:isCurrentLocalRun:)` rebases the
latest PB, checks the current run guard, writes only when a metric improves.
No fabricated film: provide original verified recorded **HWG1 visual bytes**
if the actual recorder supplies them; otherwise no film exists. Strict
envelope/metadata/versions/route/layout/weather/handling/time/score and all
pose knots validated; Eclipse layout 3 split corridors and cut flags checked.
Two metrics for the same finish share one byte array. A stale title cannot
attach its film to a different finish. Current module validates and persists
local visual bytes; it does not yet capture Swift runtime frames, render a
ghost, interpolate its optical effects, reconstruct missing films, or claim
full original appearance parity (the web appearance sidecar is not imported).

City owner calls `cityFinish(_:division:vehicleID:nickname:value:isCurrentCompletedEvent:)`
after the actual event measured the record, not from its UI selection. For a
free-drive measurement the enum accepts only Flow/Flight. Discover real
activity IDs via `discover(_:isActualLocalDiscovery:)`.

For stock Sport Time Attack first decode source input recording via
`NativeSoloAttackTape.decode(_:scope:)`. This only validates its structure.
Start a fresh replay under the *exact supported and qualified* physics owner,
actual scope/ruleset/vehicle, and fixed stock Sport assists. The owner obtains
each command from `NativeSoloAttackReplayAudit.nextStep()`, drives its exact
fixed tick and passes real observation to `observe`. Full command sequence,
early finish/hits/rejoin/lockout/final station checked; cancel/stale/foreign/
duplicate receipts fail. Only completed replay audit returns `Qualified`.
The original web format's unindexed shared-layout tape is proven against the
selected actual route by replay, never promoted from a label. On relaunch
`attackCandidate` is unverified until real physical resimulation over the
current exact ruleset; `saveAttack` requires the exact checked incumbent,
refuses stale/unchecked replacement, never treats a checksum as physical
evidence. The interface cannot independently prove that an owner supplied
actual observations; it needs the Agent X runtime and no default producer.
Native stock renderer/physics parity for event modes remains unclaimed.

A read-only `NativeSoloRecordBoardController.attach(to:content:isCurrent:didClose:)`
takes the already loaded snapshot for mountain or City; segmented categories,
actual old-layout label, per-row car and handling, true film availability.
No per-frame file read or renderer callback, and no placeholder Watch/online
buttons. Host owns exclusive presentation and Back/scope close. Attach to
the existing Native Lab, not a new app.

## Persistence limits and failure behavior

One distinct checked atomic file per board, current/previous/City and
challenge namespaces separate. HGSR + CRC32 of canonical JSON; damage,
unknown/noncanonical fields, wrong key/version and oversize fail closed.
MainActor single-process mutation guard (including callback reentrancy),
not a cross-process/shared-group database or authenticity signature.
No write on frame tick, PB ties or rejected/stale records. Combined PB+films
atomic snapshot <= 5,600,000 bytes (64 distinct possible films, actual
ordinary one-driver board <= 2), HWG1 <= 64,048 bytes, City <= 32 KiB,
attack <= 408 KiB including serialized candidate, slide/discovery <= 2 KiB.
Open/load is an event-boundary operation, not a render hot path; benchmark
large real device records before automatic board prefetch. No phone
memory/thermal/FPS claims.

## Evidence

Run `bash native/ios/solo/records/tests/verify.sh` (locked repo deps, Node and
Swift). It independently executes original source PassRun, standings,
City localBook, legacy migration, actual Orbital physics drive with
PassRecorder, HWG1 readers, Eclipse corridor geometry, and a real original
Time Attack input replay in Node. Native Swift reads those exact fixtures
and checks 63,068 source ticks, 176 stable board keys, 48 ranking edits, 21
City attempts, 1,715 corridor cases, 6 valid films plus malformed mutations,
13,239 source replay ticks, real disk round-trip/corruption and stale/cancel
refusals. These temporary fixtures are not actual user records and never
ship in an app. Actual Linux Swift 3,715 assertions / 157 refusals. Native
physics qualification is **not** the JS replay simulation or the Swift
admission audit against source observations. For actual iPhoneOS SDK +
UIKit use `verify.sh --ios-sdk` on an Apple runner. Physical device, real
integrated garage/controller, capture/render and replay-owner tests remain
with the integration owner.
