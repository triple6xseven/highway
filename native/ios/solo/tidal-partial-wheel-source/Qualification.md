# Tidal Glasshouse: first individual tyre support, bounded fractional response

**Offline/native host candidate; no product activation, no session/terrain/force
changes, no new supported driving mode, no source-wide collision authority.**
This is one real source tick after the previously qualified first-support
proof, not a fix for the user's unlocalized Build57 recoveries.

## Source and reproduction

Immutable original selected48 graph: 344 file names/content hashes; aggregate
SHA-256 `04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f`.
Exact archived host force projection: 25 files; aggregate SHA-256
`754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0`.
Unmodified original TidalSportSession SHA-256
`57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831`;
original TidalWorldSurface
`39516c9175351a8d6208d710bce96b1620a82febb9ae00de897fda2fee9d1807`.
The same earlier capture/triangle-index witness overlays are regenerated from
those exact files; no active source is edited. Stock mesh source revision
`2bb35b1ea71b80acae63d5effbf8e616adc08274`; actual base JSON SHA
`3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca`,
material JSON SHA
`26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd`.
Exact existing dependencies pinned in check.sh:
airborne oriented geometry `fea4ffb9…`, rigid axes `9a4d77db…`,
simultaneous impulse `1940c8ac…`, stock mesh witness `a72908b9…`,
physical tyre/rubber support `1ef3dde8…`, finite prism GJK `84b3db27…`,
capture `ff71ac65…`, surface witness overlay `d4a20fb5…`.

One authentic source construction `TidalPreparedDistrict()`, Glasshouse
Crest spawn fraction 0.13, stock ZXC31, throttle=1, steer/brake/e-brake=0,
nitro only for zero-based input indices 121–249. Paired source + witness
advanced the unchanged source to tick294 and then observed the **same
unsupportedFlight refusal at attempted tick295**, preserving the previous
snapshot. All 294 accepted poses match 11,466 binary64 words bit-for-bit,
source controls, tyres, sections, wheel surface identities and flight flags.
The earlier qualification already established uninterrupted all-four
physical tyre clearance at ticks255–268 and all-four rotating-rubber-envelope
clearance through the original chord at269. This new check does not repeat
Quay or a full wall-route suite.

Run:
```bash
SWIFTC=/path/to/swiftc ./check.sh selected48 projected-force \
  airborne-proof-dir simultaneous-proof-dir early-support-proof-dir \
  ZxcMobile.json ZxcMobile.materials.json
```
Actual Swift 6.2.3 Linux optimized whole-module host result green. Final
runner preflight pinned both complete graphs, all eight dependency sources
and both mesh files and regenerated both overlays byte-identically to the
optimized run. No redundant optimized rerun merely to repeat prior evidence.
No Apple SDK/GPU, IPA, device or whole-lap performance test.

## Actual fractional contact

The previous linear-pose support sweep gave the conservative chord crossing
in fraction `[.6518754959106445,.6518764495849609]` of source tick269.
The source endpoint motion is checked: signed horizontal displacement is
the trapezoid of the two source velocities; vertical uses source launch
gravity 10.035083768676321 m/s² and old/end vertical velocities
−.1435511177298378 / −.2271768158021405 m/s. Both equations reproduce the
actual endpoints, including angle/pure-roll rates. Fractional path uses
affine source endpoint horizontal velocity, actual constant-gravity
vertical and the observed source angle increments. The source discrete
tick does not itself simulate arbitrary intermediate rigid-body states; this
is a qualified fractional interpretation of those exact endpoints, not
asserted continuous original engine internals.

Re-run the all-candidate finite-source sweep over that fractional path:
rear-left (index2) **physical source cylinder**, radius .35 m, actual
walk.glasshouse-crest triangle **41673**, no earlier competing contact/road
candidate in this prefix. Actual refined interval
`[.005526955922444664,.005526971817016604] s`, upper fraction
`.6632366180419925` (remaining **.00280636151631673 s**). Contact point
(-55.4940520104812, 4.819558163581192, 153.0970948723318), exact original
normal (-.031597778768899173,.9994869091073697,-.0052439393463418384),
normal gap −3.195864357874445e−9 m. Source differential COM velocity
(24.780801866948572,−.19852424314480058,13.866481380914175) m/s,
world omega (.08455138605396814,−.0025476586278863817,
−.15337971776122875) rad/s. This derives the actual COM lever and attitude
derivative; contact normal closing .8346680995159957 m/s, versus
.8609392414158403 if directly using end-of-tick source scalar channels
as COM velocity. Do not mix geometric closure with a fictitious root/COM
velocity or apply the whole source gravity impulse twice.

The exact geometric first-contact prefix has 105 triangle/profile
certifications and 131 swept intervals; 0 nearby obstacle candidates.
All four original physical cylinders, and independently all four real
authored rotating rubber outer-ring envelopes, were tested. The latter is
conservative over spin phase, not an asserted tyre skin at unknown render
spin. Only one physical cylinder contacts.

## Rigid partial response and remaining source tick

New `TidalPartialWheelSupport` is separate from the stock axle/landing
owner. Use original stock ZXC mass and full mass-normalized inertia from the
earlier qualified rigid solver, zero normal restitution and the same .17
Coulomb friction law from that isolated solver. This is a dissipative
candidate for point contact, NOT an assertion of original rolling tyre
friction, unsprung-mass simulation or wheel-spin braking. Use true contact
normal and lever; angular momentum retained in world axes; no clamp/snap
to an upright stock state.

Two impulses, both solely wheel2:
- at refined first contact 5.526971817ms: normal .24828991048405208
  m/s mass-normalized, lost 1.2956405079133333 J/kg, 4 iterations,
  normal residual 5.882974077331404e−8 m/s;
- at 7.610305150ms: normal .0061689897320038045, lost
  .02960323653718433 J/kg, 3 iterations, normal residual
  8.963503551895347e−8 m/s.

Remaining fraction completed with three ≤1/960s steps, existing source
horizontal affine acceleration and launch gravity applied once, torque-free
midpoint full-angular-momentum evolution between impulses. No duplicated
drive-force evaluation, no artificial upward speed, no forced spring or
anti-roll kick. Finite support separation and stable selected-source plane
certificate across each advance ***and*** positional correction path:
522 triangle/profile certifications, 988 swept intervals, no nearby
obstacle candidates. Only the authenticated selected wheel plane may have
a local unilateral discretization allowance of 25µm; unknown faces, road
broad competition, unsupported obstacle shapes, changing source plane,
unresolved sweep or excessive correction are explicit failures. Largest
actual position-only correction 21.606204632520072µm (includes the previous
solver's 10µm local separation); no velocity/energy injection. After each
step the selected exact source support gap is nonnegative. Max free-motion
energy-accounting error (subtracting constant-force work)
5.695964533369846e−14 J/kg; each impulse dissipative. Does not claim
zero penetration at every intermediate fraction: the continuous lower
bound for this one authenticated plane is −25µm.

At tick-end corrected physical gap +7.398417716146868µm, remaining three
physical gaps +.032235526358661684,+.3819890064351923,+.18319078003156972 m.
Four conservative stock rotating rubber envelope gaps
+.034312261990600015,+.3717653073412943,+.003314232536673966,
+.17093933253460725 m. Final world velocity
(24.734284745082363,.02633634370441791,13.843831456555762), omega
(.5406690571620791,.028647760611696174,-.1658032182490332), world
momentum (.45961489605162426,.03967379461502939,-.41815518861527406).
Actual authored 19,024 body and 903 optical vertices sampled using
the same source sprung pose at event and endpoint (39,854 real
transformed vertex queries): body minima +.1273287/+ .1282892m; optic
+.7670293/+.7719151m. **Vertex samples, not continuous body-triangle
terrain clearance.** Source plane/tyre sweeps are the certified scope.

Stock gate is explicitly still false. Historical center gap before/old
end +.08921153995328712/+.10432771244044936 m, source original closing
−1.772049418228302. Even replacing only its closing input with real
positive wheel closing cannot legitimately invoke stock whole landing.
Corrected candidate root has authentic selected source center gap
+.10492784659838605 m, closing −1.9731354195004631 m/s, original
historical suspension gate false. The source front/rear load numbers
remain the historical two zero airborne loads; impulses belong to
individual wheel2, not a fabricated whole-axle state or permanent normal
force. Never convert candidate angular momentum to stock state using
that historical gate alone.

## Later old path is a diagnostic only, never corrected route replay

Unchanged original ticks269–294 endpoint scan: physical left-rear contact
witness on 23 of those ticks (first269, last293, worst −.04650865m
at284), conservative rubber orbit endpoint witness on 23 ticks
(first confirmed endpoint272, last294, worst −.04929081m at285).
The earlier precise sweep independently found possible first rubber
envelope crossing during270, not definite physical rendered phase.
59 unresolved face/road observations across 20 later ticks are retained
as unknown, not clearance. Old source center gap grows as high as
+.307936955m at291, and stock still reports airborne; attempted295
retains old state with unsupportedFlight. The new isolated response is
not integrated through any of these later ticks. It would be dishonest to
attribute the old wall collision solely to the first tyre contact,
assert that the route is now traversable, or quote the 26-tick lead as
a repaired-play measurement.

Four malformed actual source seeds independently refuse (previous state not
airborne, marked already touched, changed launch gravity, changed signed
source velocity). Every stored active original snapshot compared unchanged.
No fabricated authored spawn, no complete body support/unsprung-mass model,
no stock landing or product move.

**Next dependency:** bounded continuation of one-wheel constrained state
across real source terrain face changes, with independently qualified
per-wheel travel/damper/rolling traction, possible release, new contact
set, exact continuous body clearance, and source-support-compatible
return to a real grounded owner. Later previous stock trajectory is
counterfactual after contact; never feed its future posing or force receipts
as native continuation. No physical iPhone claim.
