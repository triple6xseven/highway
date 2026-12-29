# X36 Helios traffic: original source evidence, not permission to drive

Capture uses original `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(`b6ee798ba74c022ec92094864d083bbe56fb7cd1`), Node 24.24/V8 x64 and Three
r187. New tiles 133,134,135,136,151,154,190. Keep the existing west/legacy
licenses, resources, vehicle layouts and bundle identities. No new cars,
spawns, physics authority, app flags or runtime reads.

From this directory run `bash verify.sh /path/to/three`; it reads the two sealed resources already in the repository. Optional trailing arguments select equivalent X34 parked and X25 west resource files.
Both resources enforce their existing native SHA seals; `capture.mjs OUT THREE_DIR`
regenerates the compacted report and full host fixture entirely from Git.
Do not install the fixture or per-frame checks into the iPhone app.

* **Physics queries:** 1,960 edge/interior probes and seven actual 240-tick
  unmodified JS City drives (stock car 31, sport, clear, .55 throttle, 120 Hz).
  The Swift registry matches ordered direct/cached contact IDs, positions and
  speeds including negative zero, cache time/centre/IDs, and per-live-NPC
  terrain owners. Source impacts: 124 in tile 133, 244/250 in 136, 249 in
  190. These are source events, not native session or iPhone results.
* **Never clip NPCs to the player tile.** Four real drives need ground
  outside the *entire* proposed 13-tile archive: first 133 tick 76 needs
  132 (car 82), 136 tick 1 needs 137 (269), 151 tick 8 needs 150 (100),
  190 tick 1 needs 191 (264). Of 968 contact samples in the separate edge
  grid, 282 candidate centres are outside the 13. See per-tile lists in
  `summary.json`. IDs 152 and 172 can own an NPC sample even though players
  are not admitted there. A hidden NPC is skipped only while its actual
  same-session ledger says so. A missing live candidate's ground must abort
  the tick, not redefine it as a pass/miss or borrow GPU terrain.
* **What players see:** 105 actual Three CPU views (controlled orthographic
  probes plus samples from the source drives); 1,120 ordered moving mesh
  matrices. Native registry matches x/z/paint/brake metadata; full native
  moving draw/Metal from these poses is **not** claimed. Zero parked car
  centres in all seven new tiles, yet views from 133/134/135/151/154 show
  the original nearby parked IDs 28–33. Native X34 parked selection matches
  all 48 original parked matrices, all 16 words each and color batch/ID order.
  135 contains no traffic lane; that does not make its view traffic-free.
* **Real integration seams:** `CityVehicleSession.init` directly requires
  `.qualifiedWest` for traffic policy. `CityTrafficResponseKernel.candidate`
  authenticates current/previous body tiles and calls the same physical
  window's `baseHeight` for the center of **each unhidden** contact.
  `CityTrafficFullContextAuthority` already has sealed global *visual*
  height, but needs a live, unpaused matching session/history/lease.
  `CityParkedTrafficAuthority` must consume that same tick/clock/warp/hide
  state, not tile membership. Existing X27 limited visual authority still
  requires its original exact four-tile window. Do not blanket widen either.
* **Negative controls:** the old four-resident window survives refusal to
  admit each of the seven; clipping the genuine pinned edge probes to
  candidate owners would drop the 282 real samples. A lookup can be valid
  without an admissible drive, floor, collision, visible instance, or frame.
  No device/GPU/FPS or end-to-end city gameplay evidence is asserted here.

## Optional X36 post-wheel response replay

`bash verify-response.sh THREE_DIR X36_WORLD_DIR [TRAFFIC_ONLY_ELEVATION_BIN]`
uses the separate X36 archive-loader / 13-tile data proof and, optionally,
the separate traffic-only terrain decoder beside its authenticated binary.
All generated sources and executables stay temporary. Without NPC terrain:
802 consecutive post-wheel proposals match, then the four documented
frontiers reject (no guessing, skipping ticks or resuming fabricated state).
With the sealed sampler: only the **one** original unhidden-moving-NPC
base-elevation read uses that immutable sampler. Both previous and current
player centres remain authenticated by the existing physical window. The
session itself is never constructed, widened or replaced.

The oracle replays actual JS City post-wheel inputs, comparing full output
body, suspension/pulse, signed zero, all 639 last/hide/parked ledger entries,
burst FIFO/altitudes and full contact cache every step. This qualifies the
traffic **component**, not a complete native City drive. Set
`X36_CHECK_TRAFFIC_MUTATION=1` for the extra compiled negative control that
substitutes the driver's height for the traffic car's height. It must fail
on the source burst height at tile 133, tick 161.
