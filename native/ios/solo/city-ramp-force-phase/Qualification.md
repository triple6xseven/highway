# Native-recomputed stock City force phase: three authored centered ramp routes

Runtime candidates: CityRampForcePhase.swift, plus generated isolated CityStuntRampControls and CityStuntRampTyres. Depends on the prior source ramp numeric component, centered flight component and typed authored-start candidate. No active City/Stage/source owner, archive, CI, product policy or drift/physics safety gate changed.

## Exact source branches and architecture

The original pinned City.motion derives stunt from actual world x/z; two roof lanes set citySport=false, Sunrise sets true. All genuine source controls in these three routes are digital gas0/1, no steering, brake, handbrake, nitro, reverse, burn, ridge, prototype, Adrenaline, loose, body-contact or traffic/street hit. Stock ZXC31 Sport/clear/seed668 and actual authored travel starts are unchanged.

Sunrise grounded: actual existing CityVehicleControls and CityVehicleTyres reused byte-for-byte; airborne: actual existing TidalAirControls and TidalFlightTyres reused byte-for-byte. The stunt candidates are generated from exact pinned Tidal files, not a second speculative solver:
- Controls: explicit citySport=false and nonreverse guard, permit genuine grounded or airborne branch; source street=citySport&&!reverse; rack step ×1 (not ×1.46); source ordinary throttle response22 fixed Node word 3fc570f2964d96b0 (not 36); sprint=1.15+.14*clamp((abs(u)-18)/26), distinct from ordinary City1.72+.21*.../27. Existing source caster/gear/torque branches retained.
- Tyres: explicit false-citySport/nonreverse guard; source nonstreet scrub/relaxation stiffness and shape selected by actual citySport&& !reverse. Split-drift rear-drive clutch still applies on stunt (do not gate it by street!). Existing spring/load/inertia/airborne wheel torque code retained.
- These generated copies are isolated qualification implementations; if later integrating, share the explicitly reviewed mode-sensitive kernel rather than introducing a permanent duplicate physics owner. No permission to apply these branch differences to active ordinary controls.

CityRampForcePhase recomputes from actual prior native pose, control memory, wheel/flex/slide history and spring state. It derives current body tangent and the original >3 m/s equivalent-wheel rebase, authentic road slope/cross/stunt/constructed status/grip/normalAccel/launch. For terrain only, addressed genuine source forward/back height and street-distance samples are external witness inputs; for ramp it computes exact h*1.72*(mz/d)^2, and source early clear order remains. Missing, stale, unexpected terrain samples are refused. Native force outputs are then passed to the existing isolated typed horizontal/vertical transaction, not copied from the original expected source after-force fields.

CityAuthoredRampForceTransaction carries native control, gear/rpm/torque, tyre/flex/slide, previous acceleration, and committed native suspension/pose/floor across every tick. Pure preparation -> one inner typed commit -> wrapper memory publication with no fallible operation between commit and publication. Separate private token/revision; old or cross-owner prepared tokens cannot consume it. This token is NOT a CityTileLease, Stage/display/driver grant or actual source admission.

## Results (real source oracle vs optimized Swift Linux)
Source observer adds actual pre-force, after-force controls/tyres/spring/road and real addressed terrain witnesses; it independently verifies original post-step snapshot and pre-flight world source match frozen unmodified City route tape. All 511 tracked authored JS files pinned by Git blob and whole graph digest.

| Original authored approach | Ground / airborne force calls | Native continuous steps | Takeoff / first touchdown |
|---|---:|---:|---:|
| Sunrise | 540 / 456 (ordinary citySport=true) | 996 | 540 / 996, terrain |
| Skyglass | 700 / 240 (stunt=false citySport) | 940 | 700 / 940, roof serial 0 |
| Roofline | 685 / 197 (stunt=false citySport) | 882 | 685 / 882, Lift #2 and roof serial 4 |

- 2,818/2,818 actual independently recomputed force ticks from genuine pre-force inputs. 171,898/171,898 control, drivetrain, wheel, tyre, suspension, road/normal/launch channels **bitwise**, max absolute0.
- 2,818/2,818 carried native force→typed horizontal/vertical commits (no source expected post-force locals fed into this path). 171,739/171,898 compared force channels bitwise; max abs 2.7755575615628914e-17 at Sunrise flightRate tick959. All 56,360/56,360 committed world/vertical pose channels bitwise, maximum error0, exact three actual takeoff and first touchdown ticks. This includes native-computed wheel speeds and tyre/suspension load state, not just ballistic interpolation.
- 540 ordinary ground, 456 ordinary air, 1,385 stunt ground, 437 stunt air actual calls. No blockers within these clean captured controls, source routes and selected floor/terrain samples.
- 42 invalid/stale/missing/extra terrain, coordinate mismatch, invalid memory/control, inappropriate sequence/token and stale/cross-owner/double-preparation/retirement refusal checks. Invalid requests do not mutate native force histories or typed candidate snapshot. All three native launch and touchdown commit boundaries exercised.
- Existing old41 physical guarded owner/source context remains unchanged, and earlier real old41 cache negatives still apply (Sunrise missing halo152/153 tick356, other authored starts missing at tick1). Cannot claim playable native product or active route admission, GPU, iPhone FPS/heat/Apple SDK, tyre generality outside these qualified controls, new physical atlas/roof/wall/ramp collisions or complete world route. Real selected floor/terrain witnesses are recorded original source samples; not a native full-world collision/traffic/ground owner proof.

## Reproduce / integrate later

Run check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR FLIGHT_COMPONENT_DIR TYPED_COMPONENT_DIR OLD41_ARCHIVE_JSON (SWIFTC override). Regenerates exact original source route tape and addressed force inputs from pinned Git, compares receipts, regenerates isolated stunt source from pinned exact Tidal bytes, compiles actual existing ordinary force math with only unrelated prepared-to-input convenience initializers omitted in host extraction. Types extracted verbatim from current graph, not mock physics. Keep small receipts, code, generator, checks. Do NOT commit raw ~28MB force/source tapes or executables.

Next integration dependency: authenticate these same road/force branches in native City admitted owner and actual source floor/terrain/street/ramp/deck geometry, then explicitly extend a real session transaction for airborne phase and actual wall/traffic/street/camera/pose/first-frame and physical-iPhone proof. Current only-grounded active transaction and missing archive owner gates MUST remain until that independent proof; do not make a generic native start setter, enable airborne by deleting guard, or treat a numerical witness as live flight permission. This proof simplifies force/pose parity on these exact clean routes, not every City behavior.

- City revision 9c9b6057e748332cb172de3b7a96a4158debb9c6; src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1
- Complete JS graph SHA256 6be504d380d73ec5c25950cf9c59c549f1749318a680477b922c6b363f38608e
- Prior frozen source receipt SHA256 59b29fcc9452a0f87160b0b880d285472a825c5363894e48c3a34a2dd01e5284
- sunrise-ground genuine force+road tape SHA256 61d7ebd3b7b4f1ae8531c4ad3d301ab99bd40853d615e9b20e58e54e8539743c (10005469 B; 996 ticks)
- skyglass-roof genuine force+road tape SHA256 9ecccf69f10393fea7c8cb9651a2432e468c3b0ff7d50e037e284072a444f69d (9452818 B; 940 ticks)
- roofline-lift genuine force+road tape SHA256 96cc069d62724dba3b6bacb6fd15deab5686df145211bd4a1b5a8f2b330ee9a6 (8868201 B; 882 ticks)

| File | SHA256 |
|---|---|
| CityRampForcePhase.swift | a75b82ec7ade0b21ba3e4308c6a512f1dd6249fa7ff92a78db416ab87d66e4db |
| CityStuntRampControls.generated.swift | eaa4b6a67ec9364141262104c4c39d9f16b91a10569d9d59ea5bdb29ec6286c2 |
| CityStuntRampTyres.generated.swift | 45752b41fbf173121b9f6d229867fd633670a6e4c4a53d80a366625705993879 |
| capture.mjs | ccbb9904d54d771705844a9a70470aeaa781367d631df514fdc103ab642f8e09 |
| force-receipt.json | 3e4812ab10b9cd5352f2c2498113907777990b08213fc24b5d5833ba8c2a47f5 |
| generate-stunt.py | 719365958967bf30cebe1f6f26ca69b6c3bddc8df05538ba8c592bd4f72faa16 |
| extract-host.py | c74943b8f98312c44586bd36c3f44c8919bf0bbe45771afd4de03ad3a842f0ad |
| main.swift.txt | 26a9f0f8e640d0f0aa17eba35c97321d1f5c0f98efa203f5a80b3fb8ae0ec14c |
| check.sh | d439aa02c0bc936a16c74538ac77b481637693b35a294e6a189c0b1cf1027793 |
| unchanged CityVehicleControls.swift | f83da0cbed0bb36f0b16f26288a31c69f03f674d77690f277a2733e14f2179cd |
| unchanged CityVehicleTyres.swift | 39baa34de462226bd70930e6c158cc42b23d09c28219efc42c49315f9438ab66 |
| unchanged TidalAirControls.swift | ec2e8ed3c81bd5db4bb2743a327f0ce65f92346b629731980396dd472e55626b |
| unchanged TidalFlightTyres.swift | 987cc7265d266004606b9a2ee70f1b6a06afb08c3072ab5b4f945662c6f02b2c |
| unchanged TidalSignedMotion.swift | e4ca7b75e79aaeef656613698aace5adf6b27597c723057338ca22113911db49 |
| unchanged PassSuspension.swift | b5952a5ca0c3ab8405e22d1a6bcd8aa8deeee3904bdeb8371b87c6d727337679 |
