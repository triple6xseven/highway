# Optional City single-flight shadow receiver compatibility (source only)

Predecessor native receiver SHA256 5af36757a49767920421e045bbd0fc228ccbc18ff6d3f43521a1c5ce0acbc99a. The new independently selected opt-in app graph c1ae67cb614ed801071c7821eb522688d57ff8a1257371368e8ced0602c5d846 can add a **singleFlightShadowLastRun** key only after actual local Record. Without that field, existing City and Tidal classification and POST behavior are unchanged. This receiver candidate does not change the app, deploy the Worker, create a route/table or transmit real data.

The optional key is allowed only on legacy City envelopes and must match **city-single-flight-shadow-v1** exactly:

- Fourteen required integer counters, 0...2,000,000 (actual Swift cap), three required booleans. The accounting bit must match the equation emitted by Swift, including a truthful false on inconsistent counts.
- Six required summary objects, each a count 0...60 and either no percentile keys when empty or exactly finite p95Ms / p99Ms / maxMs (0...10,000, ordered) when nonempty. The full/source/post sample counts must agree because their actual measurement is one event.
- Three optional hypothetical reserve estimates are **all absent**, not null, until 8 full/source/post samples, then all present with finite ranges full 10...10,001 / source 2...10,001 / post 4...10,001 milliseconds. These estimates are never counted as actual FPS.
- No unknown keys at the shadow top level or inside the timing summaries, no free text except exact schema constant, no raw sample arrays, timestamps, identifiers or coordinate fields. Preserve preexisting report fields/validators. An iterative JSON-key scan for only new shadow-containing City envelopes refuses repeated keys (including aliases escaped in JSON) so a malformed prior value cannot be hidden behind a valid final value when the raw payload is retained. Old unrecorded reports are not subjected to this new restriction.

No change to the host/path/verb/Origin/auth/content rules, request size (64 KiB), exact original bytes, transient rate limiting, atomic SQL/global admission, five-record native_rides retention, read denial or receipt conflict/retry behavior. No web table or schema changes. The inbox remains public-write/private-read under existing limits, not owner-authenticated.

## Offline evidence

The four fixtures ../tests/shadow-receipts.generated.json (SHA256 18855ab97a74532cc8c1fbd4bd55ed42a04a8aae02d2f167b52b53a68e2c1c3a) are generated from the **actual** CityLateFrameShadow.Report Swift encoder via its actual CityDrawableWaitSamples/CityFrameTail, not hand-shaped examples. They cover empty, pending/partial, warmed with ring rollover and maximum legal duration/reserves. Inputs are synthetic timing events, not physical-device traces, GPU/SDK qualification or existing user data. Generation witness ../tests/GenerateShadowReceipt.swift.txt uses the JSONEncoder → JSONSerialization path seen in City controller.

Input pins for regeneration from the qualified source graph:
- CityLateFrameShadow.swift SHA256 cdce66dc5c8fab0b8bdf5375285b824a0911ebb6e4ed1d84a380afee42eabd25, exactly private source candidate.
- ExactTimingRing.swift SHA256 7c496e8c2b3f5b09252e389734a01d3ab174788b469a7181ad6618941973500f, exact existing percentile/ring code extraction: "import Foundation" plus newline, then section in CityX33PreviewDiagnostics.swift from "/// Nearest-rank percentile" up to next newline + "import Foundation" plus final newline. Whole input diagnostics owner SHA e0aaf917e9a7a0702c32350f4476b504ba83ffcdf55bb482167e9109259feb61.
- Copy GenerateShadowReceipt.swift.txt to Generate.swift. Swift 6.1.2 Linux in Swift 5 language mode: swiftc -swift-version 5 -parse-as-library -O -D HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW_HOST ExactTimingRing.swift CityLateFrameShadow.swift Generate.swift -o generate; ./generate > shadow-receipts.generated.json. Node tests consume actual encoded fixture shape.

node --test tests/receiver.test.mjs tests/receiver-shadow.test.mjs: 8/8 suites passed, original 3 unchanged + 5 new. Actual WHATWG Request and transactional SQLite/D1 adapter test byte-identical full log persistence, repeated receipt, conflict, caps, malformed/unknown nested/duplicate fields, size, bad UTF8, disabled bindings, and continued separation of old web rows. No live traffic.

node tests/receiver-legacy-parity.mjs /path/to/exact/pre-shadow/worker.mjs: pins predecessor SHA, 2560 old City/Tidal classifier comparisons plus 24 old endpoint comparisons (HTTP status, exact headers/body, SQL text/arguments and limiter calls), all identical; old suites also pass unchanged in original receiver. No live traffic.

Activate only after the actual opt-in app SDK graph is qualified and reviewed integration/deployment separately authorized. Rollback restores the exact former Worker version; no D1 migration or record deletion. No IPA, device installation, server deployment or new production traffic was performed here.
