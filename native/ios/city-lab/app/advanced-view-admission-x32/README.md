# X32 typed advanced view admission (source-only candidate)

Base public X31 6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c, tree
33602496a5912b3e3232c545b42c6b5cf1000222. Only this new directory is
owned here. The existing Stage, app target, renderer, physical policy,
stored resources, Apple build and deployment are unchanged.

## Actual authority join, not a second view/physical owner

This source-only consumer takes the real existing Stage's
CityStageComposedSourceBinding<ZxcAppearanceSelectionOwner.Snapshot>.Frame
and a real typed CityAdvancedClearMaterialFrame produced by the new
material owner on its accepted advanced Chase camera and accepted
warp-aware advanced vehicle pose. It owns no session, camera, material
clock or appearance store, and does not compute any of their formulas.
The Stage must already own the same exact physical session/lease and
read binder, and keep the actual owners alive. Weak owner references
ensure this source adapter doesn't extend Stage/read-owner lifetime.

```swift
let candidate = try admission.prepare(frame: stageBoundFrame, material: acceptedAdvancedMaterial)
let prepared = try admission.withAccepted(candidate) { binding, frame, current in
    // Qualification preparation/encoding only, on the one actual Stage
    // acceptance scope. Call current() before opening the private shared
    // render encoder and between/after components, outside binding's
    // withAcceptedTraffic/Street inner callbacks.
    // Read frame.frame (actual binder Frame), frame.glViewColumns,
    // frame.glProjectionColumns, frame.glClipColumns, frame.material,
    // frame.look, frame.stamp. Return nil/throw means discard the private
    // uncommitted command; never commit or present inside this scope.
}
```

The consumer validates actual Stage stamp physical owner (not numerical
pose/tick equality), exact binding ID, actual committed snapshot, camera
receipt ID, material receipt ID, original GL clip matrix, viewport/eye/
planes/terrain input and the actual material Float32 words. Exact copied
values are compared by bit pattern, not guessed/reconstructed from a Metal
projection; camera's explicit glClip and glProjection are used, metalClip
is never substituted. Both immutable look snapshots must be accepted by
the **same actual** material owner's Ashley selection owner, not merely
have the same appearance descriptor/catalog or generation. This owner
supplies only the verified clear/stock/mobile Eco, reduced-motion quiet
scope already covered by X31's source material lane.

Candidate initialization is fileprivate, and each actual Stage receipt
can issue at most one local candidate. Each qualification encode attempt
consumes it even on throw or nil. A synchronous read holds the existing
Stage's private withAcceptedComposedSource guard across preparation.
Recheck actual short scoped material and binder acceptance before/after
the caller's body and between component preparations; never recursively
reenter one owner's busy read guard. The @MainActor current callback is
non-escaping and also scope-token checked, invalidated on return, throw
or an explicit local cut. Invalidation during a callback retires the
local permit before post-check without changing physics or submitting
anything. The root pass, not this source admission, owns the private
command discard on any nil/throw. No progression, command, GPU buffer,
presentation result, or fake terminal is generated here.

## Mandatory activation refusal

There is **no currently available genuine Stage advanced stamp factory**.
The unchanged advanced Stage still reports unavailableAdvancedDynamics
and cannot mint its legacy CityStageLiveChaseFrame. The current X31
same-file overlay composedLiveSource(binding:frame:look:) remains
unavailable for real advanced Chase. Copying numeric data into a legacy
camera or using its host-only controlled stamp factory would violate
this gate.

A later stage integrator must, inside the actual Stage's private session
and live run/epoch guard, create the read-only advanced pose binding on
that **already-existing** session and lease, own its camera/material and
genuine appearance acceptance, then issue the real exact Stage-owned
stamp from that same current advanced camera/material receipt. This
must preserve actual committed travel/Recover reset and same-clock
pause/resize/look/cut rules, never mint from an arbitrary input array.
Only then may its source candidate flow through this adapter to the
separate actual shared-pass resource owner. The tested host-only
controlledComposedSourceForHost factory is not that production API.

CityAdvancedViewPublicationGate is unconditionally closed:
productionAvailable == false and requireProductionAdmission()
always throws physicalDeviceEvidenceRequired. No "passed" bool,
user report JSON, simulator frame, compiler result, CPU test, synthetic
endpoint, or offscreen-only test can unlock it. Even the separate X31
iPhone offscreen proof is not the true live advanced Stage/device/
presentation proof. This newly authored typed candidate is only built
when both explicitly test-oriented HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
and HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK flags are set; current shipping
targets include neither new path. No production-enabling flag is provided.

Any future approval requires the actual phone source/scene visibility,
command lifecycle and presentation checks. Integrator must use existing
single pendingMetal:MetalFlight, real terminal latch, actual device
driver completion, and true drawable presentation identity. Strongly
retain the exact accepted look and actual render resources until the
matching real terminal even after a cut, no separate live session,
invented completed/presented state or timer-based drain. This is future
work, not this source qualification.

## Qualification

```sh
python3 native/ios/city-lab/app/advanced-view-admission-x32/tests/verify-admission.py \
  /path/to/advanced-source.json /path/to/CityPracticeAssets \
  /path/to/CityPracticeAdvancedAssetsV1 /path/to/CityComposedVisualAssetsV1 \
  /path/to/chase-obstacles.json --negative-control
```

The exact immutable source witness is
af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e,
the original static obstacle archive is
ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182.
The first real original orbital Chase row (x=0,z=127,tick/warp=0,
896×414, reach 305.76) is compared independently against genuine native
vehicle transforms, original source camera matrices and exact terrain
selection bins, not the previous X31 controlled overhead fixture. The
test creates a disposable exact X31 Stage overlay and appends a
**host-only** private same-session pose factory for this qualification.
The tracked Stage remains SHA
e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88.
The actual pinned Ashley selection source is compiled unchanged against
its separately existing host-only prepared asset-store fixture, with no
new appearance asset or GPU claim. An independently opened actual
physical owner is used exclusively as a negative control for
same-numeric foreign identity; it is not an alternate live session.

Real CPU input plans for terrain, moving traffic and street are prepared
under one current Stage scope and reentrant actual pause/step refusal.
The test refuses direct production admission, consumed-candidate/
receipt reuse after success/throw, wrong camera/material IDs, raw
material word change, foreign numerical physical session, foreign
same-generation actual Ashley owner, callback-time cut, and same-clock
old camera receipt. The compiler tests attempt direct private Candidate
construction and escape of the synchronous current callback. The optional
compiled mutant drops only the actual physical-owner comparison and
must cause the specific same-numerics foreign owner test to fail.

Actual verification uses the Linux Swift host, exact 83 existing/new
source files and disposable test overlay. It cannot certify Apple SDK,
GPU or real phone presentation; isolated host-only stamp does not
activate the advanced Stage. No app/Stage source edit, existing
shipping path, server action, or full City readiness is claimed.
