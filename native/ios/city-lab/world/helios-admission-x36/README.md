# Helios bounded physical-window planner (X36, isolated)

This is **not** a new City mode, a data archive, or a switch in the app. It plans a synchronous replacement in the existing vehicle owner's cache. Source reference: City v4 `9c9b6057e748332cb172de3b7a96a4158debb9c6` (`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Native base: `77631b4e98a22e63f1aa3300a02897752b070c2b`.

## Contract and limitations

- Original `src/city/blocks.js:chunkIndex` and `chunks` are the physical ownership reference. The JS world has all 324 chunks; there is **no** original four-tile physics residency policy. `blocks-view.js:draw/predict` uses the camera frustum, speed and horizon to warm GPU buffers. Do not copy that visual policy into collision authority.
- Actual source Helios region 4 contains 16 tiles. Two already-qualified legacy pools (170/171) remain eligible; new pools 152/172 and pool+ramp tile 153 are excluded. Seven ordinary additions are 133–136, 151, 154, 190. The independent JS oracle re-derives this from actual `region`, `heliosPool` and `floorRamps`; a candidate ID does **not** authorize loading a tile.
- Input is the owner's **committed** body and sorted resident IDs. The center must already be resident. Bound physical support by the terrain gradient (±1 m), stock wheelbase/track offsets, and current-body `CityVehicleSupport.load` curvature samples (up to 9 m). Refuse if any member of the conservative ±9 m square is unavailable. This may stop **earlier** than a particular driving direction would require. The 17 m warm square loads only sealed neighbors connected by ordinary sides; it must not jump diagonally across two excluded tiles. Reuse an existing window until a warm member is missing; for a replacement keep only compatible old members. All windows fit one 2×2 square, with at most four resident tile heights (26,896 bytes, **not** peak transient memory).
- This is not a prediction/certificate for a complete next tick: new position, collision projection, scheduled traffic, checkpoints, and Recover may query more distant points. Those actual kernel/lease checks must still refuse atomically. No implicit warp/step/retry, invented samples, geometry clamping, visibility-derived reads, or mutable staged plan. Failed *admission* keeps the previous window and physics. A later *physics-step* failure preserves physics but need not revert a successful cache prefetch; these are distinct transactions.
- Cache receives the same `CityVehicleSession.admit` with its real lease, including on no-change. An old request, paused/retired owner, over-capacity cache or unsealed tile cannot gain physical authority here. Shared scope/resource proofs and active app remain unchanged.

## Integration seam (not wired)

The only new production source file is `CityHeliosAdmission.swift`. Create `CityHeliosSessionAdmission` **per resumed stage run** using the same actual archive+session bound by that stage. Inside the advanced branch of `CityPracticeStage.advanceBatch`, before each real fixed tick and only after the stage's own live guard, pass `request`, independently read current live run (or nil if not live), and `session.lease`. Never manufacture the current argument from the request. Discard binding on epoch/lease change. Leave historical lanes alone. The helper is an implementation detail for the stage owner, not a public coordinates/admission endpoint.

The shipping stage currently checks only its X24 west/east x thresholds, the archive supports exactly legacyFour/qualifiedWest, and other kernels have additional scope gates. A new fully verified archive and matching floor/traffic/Recover/visual proofs must land before allowing a wider playable scope. The session itself still enforces the real archive on every cache replacement.

## Reproduce

From repository root, with Node and swiftc available:

```bash
native/ios/city-lab/world/helios-admission-x36/tests/verify.sh
# Optionally also execute an actual six-tile western-window replacement:
native/ios/city-lab/world/helios-admission-x36/tests/verify.sh /path/to/terrain-west.json
```

The optional file is the existing advanced pack's sealed 129,503-byte `terrain-west.json` (SHA-256 `f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8`). The mandatory gate uses the committed legacy archive, untouched original JS ownership queries, and real Swift feedback. The optional gate also replays 1,362 genuine original JS City.step ticks across a four-way junction, checking the same native vehicle against the old scheduler, an owner with delayed prefetch, and independently captured source position/reverse. The broader 13-tile continuous geometry exercise is synthetic, not a 13-tile driving qualification, Apple build, device test or frame-rate result.

Regression witness: at committed (130, −11) in tile 154, the 17 m square touches [153, 154, 171, 172], but 153 and 172 are unqualified. An early clipped-square candidate proposed [154, 171]. Their source centers are diagonally separated, so the corrected result is [154] and a preexisting disconnected [154, 171] window is refused. This prevents a false ordinary-to-ordinary connection at the blocked corner without pretending the whole ring is drivable.
