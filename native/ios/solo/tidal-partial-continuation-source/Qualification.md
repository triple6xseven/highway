# Tidal Glasshouse: consecutive partial-state force/rolling boundary

**Source-only isolated continuation. No product, live session, stock landing,
route admission, shared renderer, CI or IPA change.** Previous actual tick269
partial response is preserved. The purpose is to attempt the next actual
source-command interval from that corrected state, not the unchanged old
future trajectory or to hide an unsupported rolling state behind a
whole-body landing.

## Immutable inputs and replay

Previous frozen partial-wheel source SHA-256
`218b08c99c7ab64e2856572c51de3e956adc276c6094552e120f37fb1f418885`
(previous source proof pushed 738cd69, as supplied by integrator); prior
proof receipt SHA-256
`bcf9d0ef3737c2327da56f78a1a3088f23d74e4ee446a87cad1bc2d1aaa2199a`.
The new appendix is concatenated after that SHA-verified offline file, so
its internal support geometry, rigid trajectory and original impulse
implementation remain identical. No changes to the earlier owner file.
Selected48 immutable source graph 344 files aggregate SHA-256
`04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f`,
projected force graph 25 files aggregate SHA-256
`754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0`.
Prior verified capture (source session SHA `57d9990f891b…`) and floor
access witness (source field SHA `39516c917535…`) regenerated; actual
stock base + materials byte-sealed SHA `3f818304af4f…` and
`26f39f7fe56b…`, original model source `2bb35b1ea71b…`. See check.sh for
full pins.
One paired original route: actual TidalPreparedDistrict, Glasshouse Crest
fraction .13, original digital throttle1, no steering/braking, nitro
zero-based input121–249. Recompute the exact frozen tick269 partial
geometry result and then **use it** as the independent candidate seed.
Historical source snapshot is retained unchanged for an independent
counterfactual replay. No Quay, no old295 duplicate or full-city replay;
already qualified in earlier proofs.
```bash
SWIFTC=/path/to/swiftc ./check.sh selected48 projected-force \
  airborne-proof-dir simultaneous-proof-dir early-support-proof-dir \
  partial-support-proof-dir ZxcMobile.json ZxcMobile.materials.json
```
The original source branch, controls, force math and earlier tick269
candidate remain unmodified. Host only; no iPhone/GPU claim.

## Independent source force projection

Project the **actual corrected COM** velocity and full forward body axis
to the source signed horizontal force frame. Derive heading rate from
its true 3D direction derivative (world angular velocity), not a guessed
Euler state. Root support normal/section queried from actual immutable
field with platform precedence. Bind real tick269 snapshot control/tyre
history/source pose to the exact source step; reject stale or unrelated seed.
Run the original TidalAirControls, TidalFlightTyres, TidalSignedMotion in
source order, with the original next command. Use the existing source
gear/rpm/rack/axle memory only as **historical equivalent-axle state**.
No physical spin reconstruction or future source pose adoption.

Original airborne load sets grade force, axle loads, yaw moment and all
contact forces zero; independent analytical proof restores the same
source drag acceleration `0.6125*drag*speed²/mass` along actual horizontal
COM velocity and actual launch gravity. Assert exact zero forces and
delta consistency between independently calculated drag and source signed
motion. That translational acceleration remains valid for zero-contact
interval even while equivalent spin/drivetrain torque and body angular
reaction are not uniquely mapped. No source stock position or yaw from
motion.finish is applied to rigid state, no double full-step impulse.
Source candidate torque/rpm/spin reaction are **observations only**.

## What is and is not qualified

The previous point contact response is a rigid proxy, not a spin-aware
individual tyre solver. Its chassis-only friction impulse retained
full body angular momentum, but the original TidalFlightTyres represents
two equivalent axle wheel speeds, not four wheel angular states. After
one independently contacting left rear wheel, prior source equivalent
rear speed cannot determine its physical rolling speed, the other rear
wheel's speed or individual unsprung travel. The source pure-pitch
wheel reaction cannot be applied retroactively to the new rigid owner.
Even granting the additional assumption that the equivalent source speed
is an arithmetic mean, distinct pairs with the same mean can demand
opposite tread-slip correction at the *same* exact physical contact.
Do not invent a stock ground load, choose an arbitrary wheel split,
clamp world momentum, or replay an old future pose to make more ticks
appear complete.

The append-only candidate probes a conditional continuation of exactly
the previous torque-free full-inertia rigid phase, with the independently
derived source linear acceleration and source rack-rate observation.
It checks all four physical tyres and four conservative authored rubber
orbits against genuine source triangles and every nearby certified obstacle
box, including finite competing planes/analytic-road guards. Each segment
≤1/960s; exact body momentum held between contacts and constant-force
energy accounting checked. At first new tyre contact or unresolved face/
road/primitive, produce a typed pending receipt; a nominal geometric
witness is NOT a source spin/unsprung/rolling transaction. Committed new
source/physical ticks are explicitly zero if the missing angular/rolling
owner remains unresolved. The original source aerodynamic angular law
and wheel reaction have not been fused into this rigid phase; this is why
a nominal next-state witness cannot authorize actual drivetrain/contact
continuation, even before fresh rolling contact.


### Refine near-tangent support rather than confuse a work bound with a bug

The first verified attempt from the corrected state found the original
general support sweep hit its bounded work limit on a near-tangent tyre
clearance. No state was committed. Do not equate that search failure to
body/road intersection. Use the actual fixed rear-wheel cylinder support
function on the inherited exact source plane:
```
s = dot(wheelAxis, normal)
gap = dot(wheelCenter - plane.a, normal)
      - halfWidth * abs(s) - radius * sqrt(1 - s*s)
```
Differentiate against the actual constant midpoint Rodrigues angular
velocity of the candidate track (not its changed angular-momentum-rate
sample). Stable axial sign and radial norm > .95 are required. With
(a=|s|_{max}), (b=sqrt{1-a^2}), angular speed (w), and center
offset length (l), a conservative absolute second-derivative bound is
[
  |ncdot a_{linear}| + w^2(l+h+R(a/b+1/b^3)).
]
Only a strictly negative derivative upper bound for the whole substep
can certify monotonic closing and bisect the first zero. Compare analytic
derivative to independent numerical geometry derivatives at nine
interior times. An authenticated selected source plane/point and tiny
contact bracket are required. Exactly that one physical-cylinder
triangle may be handled by the monotonic support proof; all other
physical/rubber shapes and other finite/coplanar/competing triangles
must independently clear through the same contact time using the prior
geometry, finite prism, road and obstacle bounds. If the bound cannot
identify a unique support event, report pending, not a made-up new
surface. No new rolling impulse or commit without spin/unsprung ownership.

### Required next independent architecture

The existing original axle equivalent effective wheel mass
`0.024 * 1345 kg` in TidalFlightTyres gives equivalent axle rotational
inertia (I_{axle}=0.024Mr^2=3.9543;kg m^2) for .35m radius.
Choosing two identical, symmetric physical wheels per axle yields
(I_{each}=1.97715;kg m^2); that is an explicit new model assumption
which can be independently qualified to recover the exact source
equivalent no-contact law under symmetry, not an already recorded
individual source wheel state. Original source reaction
`clamp(0.024 * radius * (after-before) / pitchRadius2, -0.09, 0.09)`
is an equivalent angular action-reaction, not authority to clamp
new rigid world momentum.

A spin-aware first-contact owner should include each wheel relative-spin
inertia and joint coupling already *at tick269*, preserve chassis plus
relative-wheel total world angular momentum under normal/tangent
contact, and evaluate slip velocity with each physical rim speed.
Do not add wheel angular momentum retroactively to the frozen
chassis-only impulse (that would double-count the contact torque).
The original equal-axle response can be a checked special case when
unloaded and symmetric. After an asymmetric individual contact,
source mean is not a physical left/right state. This is the concrete
next source-dependency, distinct from body-terrain and full spring/travel
qualification.

## Measured result (Swift 6.2.3 Linux optimized WMO host, GREEN)

Final exact runner preflight verified all source graph/dependency/mesh
pins and reproduced both scratch source witness overlays plus the
concatenated candidate byte-identically. The refined optimized host run
passed; no gratuitous third source replay.

Original paired source accepted 276 ticks and 10,764 pose words bitwise,
with controls/tyres/sections/flight flags matched. Source-only comparison
at 270 reproduced original air-control and signed motion results exactly
(including source pose, wheel speeds, original zero tyre forces). Actual
old 270–276 are recorded only as counterfactual, with old stock center
gap +.1187456970m at270 increasing to +.1943086705m at276; original
historical stock touch remains false. Previously qualified original wall
refusal295 is not rerun and is not claimed repaired.

Actual corrected seed at end269:
- COM (-54.72003857198877,5.2391225329698266,154.42988392608015);
  velocity (24.734284745082363,.02633634370441791,13.843831456555762);
  total chassis rigid momentum (.45961489605162426,.03967379461502939,
  −.41815518861527406), all exact previous receipt.
- Source partial physical rear-left cylinder starts +7.398417716146868µm
  clear of source face41673. Actual body point normal closing
  .00719647766017259m/s.
- Measured projected candidate COM signed local (28.344955656908997,
  .00023706455348282418)m/s, geometric heading 2.081049485544832rad,
  actual derivative of heading −.026629458750726476rad/s, slip
  −8.36355351374607e−6rad, actual root vertical velocity
  +.03305460850972508m/s. Original current source floor shoulder.glasshouse-crest.
- Original next raw command (gas1 and nitro/steer/brake/e-brake0)
  processed in existing source order. Candidate-derived rack
  −.000323518603975753→+.0005439122369669909, gear1, rpm8758.696741257763,
  axle torque0 and source equivalent pitch reaction0 on this exact
  historical observation. Front/rear equivalent wheel observations
  28.229294640565232/30.233207900664436m/s (unchanged); these are **not**
  newly reconstructed individual physical wheel speeds.
- Actual independent source drag (−.2330675478519595,−.13044839920411277)
  m/s², acceleration magnitude .26709037181554846, power −7.570664745767715
  J/kg/s. Vertical source launch gravity −10.035083768676321m/s².
  17 independent historical equivalent-axle-speed variations give identical
  binary64 chassis drag + zero-load tyre forces while producing **nine
  distinct drivetrain torques and wheel-angular reactions** (torque
  0..13090.780348377422Nm, reaction 0.. .05624981075340019rad/s).
  Do not assume the zero nominal historical reaction resolves actual
  physical individual spins.

First refined nominal conditional next event at tick270 elapsed
**[.000694544116655987,.000694545110066733] s** (~.694545ms), actual
rear-left physical cylinder against the same source face41673,
walk.glasshouse-crest. The previous broad search's near-tangent work limit
is resolved, not waived. Positive starting analytic gap
7.398417715964722e−6m, end of attempted 1/960s segment gap −5.498039475471117e−6m,
midpoint derivative −.012380586997114511m/s, rigorous curvature
10.665099102985257m/s², whole derivative upper bound
−.006825847880976358m/s. Nine numerical differential checks against
actual geometry, max error 6.886306433070977e−9m/s. Bisection event gap
−5.7262250496847855e−12m; actual selected local source normal stable,
point (−55.40739417189414,4.822549600983477,153.1450939249468),
normal (−.031597778768899173,.9994869091073697,−.0052439393463418384),
normal geometric closing .014110505316978137m/s.
107 other actual finite triangle/profile pairs, all 107 intervals passed;
all other physical tyres and real authored rotating rubber envelopes
clear in that conditional prefix. 0 nearby obstacle candidates. Actual
same-event-source-spring 19,927 transformed stock body/optical vertices
at that state sample clear minima +.12852011595495672/+.7731052285210502m;
not continuous body-terrain collision proof.

Nominal contact-time COM (−54.70285955168314,5.239138404321934,
154.4394990600592), velocity (24.734122869156685,.01936652534377373,
13.843740854257979), world momentum exactly unchanged from the
corrected269 seed, omega (.5406715205056678,.028577049127507245,
−.16580721080638527). Constant-force work accounting residual
1.8475445756616082e−9 J/kg. Actual nominal center gap +.10629588800939338m,
historical stock gate false even if supplied true positive wheel closing.
No forced landing, no new impulse applied, no fake reset or recovery.

At this genuine inherited-plane next support point, the physical left
wheel requires 28.16429577432987m/s rim speed for no circumferential slip
(radius .35m). Historical source equivalent rear speed remains
30.233207900664436m/s. Two valid interpretations even under an extra
mean-axle assumption:
- (left 27.66429577432987, right 32.802120026999006)m/s → signed slip
  +.5000000000000047m/s;
- (left 28.66429577432987, right 31.802120026999003)m/s → signed slip
  −.49999999999999495m/s.
Both preserve exactly that same equivalent rear mean; they yield opposite
actual rolling-contact friction demands. Neither is chosen as state.
The previous rigid solver would give normal-only impulse .004263833120279127
m/s mass-normalized, while its chassis-only .17 friction candidate gives
normal .004195834400005307 and tangent .0007132918480006541. These are
checked comparisons only, not a physical rolling solution.

Four explicit negatives: stale historical tick, mismatched source rack,
historical source marked grounded, and unsupported nonzero-steer command.
Typed status `newWheelContactRequiresRolling`. **Zero new committed ticks
or live source/physical authority** because the remaining ~7.639ms requires
spin-aware and unsprung individual wheel joint ownership; no future old
source positions are fed into it. Genuine geometric progress: isolated
the unique next source support event and demonstrated the rolling law is
underdetermined, rather than merely citing the earlier recursion budget
or pretending successful full-tick continuation.
