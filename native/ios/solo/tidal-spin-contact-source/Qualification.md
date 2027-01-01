# Tidal Glasshouse: new individual-wheel coupled spin/rigid owner

**New architecture candidate, offline only.** Not stock individual-wheel
parity: the original stock model has two equivalent axle speeds, and
its pure-pitch airborne wheel reaction does not resolve an individual
rolling wheel in asymmetric physical contact. No active repository,
City/Downhill session, original force/source file, CI, packaging, IPA,
permissions, renderer or product modes change.

Reconstruct the original uncontacted source pose up through the actual
first rear-left physical tyre support on source Glasshouse tick269.
Seed the new model *there*, before any rigid-only contact impulse. Never
seed from the earlier chassis-only after-contact state; doing so and
adding a new wheel spin impulse would double-count contact torque.

## Source and independent reproduction

Original selected48 source graph 344 files aggregate SHA-256
`04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f`,
exact force projection 25 files aggregate SHA-256
`754c1ecfbc185d388c266d90940103deeb612551c592b1f625a926f93751fbc0`.
Prior isolated first support and body/geometry proofs remain frozen.
Prior partial-support source SHA
`218b08c99c7ab64e2856572c51de3e956adc276c6094552e120f37fb1f418885`
and previous source-only continuation appendix SHA
`9de17729d39e5059fe8d71476f1e8272f6932074386060a03a6174bf37ba3a9e`.
New spin-aware route appendix is concatenated after these exact sources,
retaining the previous actual source curve/triangle support oracle,
wheel geometry, original controller/air force projection and competing
face sweep. Original session SHA `57d9990f891b…`, source field SHA
`39516c917535…`, source stock geometry asset revision `2bb35b1ea71b…`,
asset SHA256 `3f818304af4f…` and `26f39f7fe56b…`. Full pins in check.sh.

One actual paired original route: TidalPreparedDistrict, Glasshouse Crest
fraction .13, original digital gas1, steer/brake/e-brake0, nitro
zero-based input121–249. Reuse earlier full genuine airborne clearance
qualification; on the actual tick269 source prefix recompute the single
physical contact and all competing source finite surfaces/stock rotating
rubber envelopes. Compare original source through272 against exact
witness (not using its future pose to drive new candidate). No Quay or
repeating old295 wall run merely for a number.

```bash
SWIFTC=/path/to/swiftc ./check.sh selected48 projected-force \
  airborne-proof-dir simultaneous-proof-dir early-support-proof-dir \
  partial-support-proof-dir continuation-proof-dir \
  ZxcMobile.json ZxcMobile.materials.json
```

## Explicit physical assumption and correct angular accounting

The physical tyre collision radius .35 m, mass 1345 kg and axle-mean source
effective wheel mass fraction .024 come from the original profile and
TidalFlightTyres source `wheel+dt*torque/(mass*radius)`. The source
equivalent no-contact axle inertia is (I_{axle}=.024 M R^2=3.9543
kg\,m^2). Choose two identical physical rotors per axle **only for this
new initially unloaded synchronous handoff**, (I_i=.012 M R^2=1.97715
kg\,m^2), normalized (k=I_i/M=.00147m^2). Each left/right rim speed
starts identical to its actual historical original equivalent axle speed
before the first real contact. This is a declared new model initialization,
not pre-existing physical source spin data. Thereafter carry four
independent canonical relative-wheel angular degrees of freedom.

Use source-derived earlier rigid yaw/pitch/roll inertia as **locked** body
inertia (I_L), approximate model rather than a CAD-measured chassis.
Source actual wheel axes from the body's 3D basis and original Ackermann
rack formula. For positive forward rim speed, relative spin about wheel
right axis is negative. With (a_i) actual unit wheel axis and
(q_i=dot\theta_i), the total angular momentum and canonical wheel
momenta (mass-normalized) are
[
 L=I_L\omega+\sum k a_i q_i,\qquad
 p_i=k(q_i+a_i\cdot\omega).
]
Use positive-definite (J=I_L-\sum k a_i a_i^T), not an additional locked
rotor inertia counted twice:
[
 \omega=J^{-1}(L-\sum a_i p_i),\quad
 q_i=p_i/k-a_i\cdot\omega,\quad
 E=\tfrac12 v\cdot v+\tfrac12\omega^TJ\omega+
 \sum p_i^2/(2k).
]
Cholesky solve in chassis axes; validate SPD, finite states, original stock
source axle geometry, no angular clamping or upright conversion. Independent
equivalent expanded kinetic-energy identity checked at construction.

At an actual rear wheel contact point (P), (r=P-COM),
(t=a_i\times(P-C_{wheel})). Actual contact velocity includes **relative**
rim motion (v+\omega\times r+t q_i). For contact impulse (j):
[
 \Delta v=j,\qquad \Delta L=r\times j,\qquad
 \Delta p_i=t\cdot j.
]
Only the contacting rotor canonical momentum changes. Chassis response is
coupled (\Delta\omega=J^{-1}(r\times j-a_i(t\cdot j))) and
\(\Delta q_i=(t\cdot j)/k-a_i\cdot\Delta\omega\), yielding the
symmetric generalized point effective mass. No independent old rigid
impulse and separate guessed rotor torque added. Normal nonnegative
unilateral impulse, zero restitution, same isolated .17 Coulomb disk
and bounded exact effective-mass two-dimensional KKT friction solve.
Friction candidate is dissipative and spin-aware; NOT the complete source
speed/load-specific rolling tyre curve, differential or independent
unsprung vertical/spring law. Front steering-contact velocity and
multiple simultaneous wheel support remain outside this single isolated
rear contact scope. Numerical local position-only correction separated
from velocity/momentum impulse; energy work compared to
\(j\cdot(v_{point,before}+v_{point,after})/2\). Total moment conservation
is about COM across the impulse, not claiming zero artifact in origin-
about momentum from the tiny numerical position correction.

Between genuine contacts, generalized total world angular momentum and
four canonical rotor momenta persist. Bounded midpoint rotation computes
the gyroscopic coupled omega at predicted half orientation and rack.
Ballistic translation uses only actual source linear force, not a second
position integration. Prescribed rack changes can exchange energy; account
midpoint rack work at fixed canonical momenta, not call an artificial
energy increase conservation. Independently certify exact source support
clearance, with a tiny local numerical penetration allowance only for the
authenticated wheel plane and correction path. No fabricated spring force,
ground clip, or stock landing.

Next source no-contact drive observed from actual modeled individual
rim-speed **means**, true COM/axes observation and original next command.
Existing source air force sequence supplies source-equivalent longitudinal
delta and validated zero-load drag. The original unloaded wheel effective
mass formula yields an equivalent axle torque impulse; split that canonical
impulse per wheel, \(\Delta p_i=-k\,\Delta v_{equivalent}/R\), preserving
total world angular momentum. An ideal undriven free rotor retains its
canonical momentum even when body rotation changes its actual relative
speed. Do not hold an undriven relative rim speed fixed (which would
require bearing/servo torque). Because this is a physical coupling,
actual relative wheel speed change may differ from the original uncoupled
mean-speed command. Use it as the next physical observation, not overwrite
it with the original requested equivalent speed. The aligned symmetric
source reaction identity
`0.024 * radius * (after-before) / pitchRadius2`
is tested separately for prescribed relative target and for actual
relative increments of the canonical actuator. Canonical engine/brake
work equals the average relative-wheel angular rates dotted with
the canonical increments at fixed total L. No independently applied
historical pure-pitch impulse or old full future pose. Source aerodynamic
angular damping and individual sprung/rolling traction calibration still
separate. Geometry continuation from the new actual corrected state, not
the previous chassis-only tick269 state or original future route.


## Actual source handoff and geometry

At original actual tick268 and source tick269 both equivalent axle speeds
are unchanged (front 28.229294640565232, rear 30.233207900664436 m/s).
This is an important restricted admission: this exact first-contact tick
has no original source equivalent-wheel drive increment requiring separate
fractional allocation before the event. Different initial actuator-active
handoffs remain unsupported; no interpolation of nonprovided physical
left/right wheel states. Real source refined first-contact time
0.005526971817016604 s within tick269, original walk.glasshouse-crest
triangle41673, wheel2, geometry point
(-55.4940520104812,4.819558163581192,153.0970948723318), normal
(-.031597778768899173,.9994869091073697,-.0052439393463418384),
normal closing .8346680995159957m/s. Same actual earlier precontact
source geometry (not the earlier post-impulse state). Explicit symmetric
front/front/back/back initial spin speeds at the unloaded handoff.
Actual initial COM (-54.78945415085513,5.2389902935266175,
154.39103165794205), velocity (24.780801866948572,-.19852424314480058,
13.866481380914175); full initial world total angular momentum with
rotors (.3623450809581301,.017120688616539405,-.6488610485818477);
canonical p_i [-.11882009146451718,-.11882009146441613,
-.12723652662795792,-.12723652662795792] (mass normalized). Initial
total mechanical energy 423.8427034892588 J/kg including rotor energy.

First real contact coupled solve:
- normalized normal impulse .2594212464949213, tangent
  (.0007460592338557436,.0002549338381214802,.04409456402892104),
  total loss .1330571615335998 J/kg (includes rotational energy), five
  iterations, normal residual 4.52234501981813e−8m/s, friction residual0,
  generalized work residual 1.3988810110276972e−14 J/kg,
  total angular-momentum residual 6.206335383118183e−17,
  canonical rotor residual 5.204170427930421e−18. Correction
  10.003195864357875µm; guaranteed corrected source normal gap +10µm.
- Physical rear-left rim speed 30.233207900664432→28.301396546657433m/s,
  other rotors have unchanged canonical p (their relative speed may change
  in response to chassis rotation). Previous chassis-only rigid proxy
  lost ~1.2956405 J/kg at the same first geometry; new energy comparison
  includes individual rotor energy, not body-only. No previous impulse
  stacked into this model.
- Remaining exact fractional tick269 integrates actual source gravity and
  signed horizontal acceleration once, three ≤1/960s steps.
  Second actual authenticated individual impulse at 0.007610305150349937s:
  normal .006458401667334068, lost .00020554999906607918 J/kg,
  three iterations, work residual1.4936023338268933e−14, maximum local
  correction21.596292439323626µm. Whole source/candidate tick269 complete
  with independently modeled spin, no stock landing. End269 actual
  modeled rim speeds [28.14771677060822,28.147716762047914,
  28.270598281227016,30.151587019634228] m/s, genuine left/right asymmetry.
  Aggregate physical source observation means [28.147716766328067,
  29.211092650430622]. End COM (-54.71993338540847,5.239158267759668,
  154.4300660217322); velocity (24.772285480056162,.03931091715576087,
  13.90989430168645); total world angular momentum (.688170132909505,
  .05814162156303049,-.8395793790967939); four canonical p
  [-.11882009146451718,-.11882009146441613,-.11933637392664764,
  -.12723652662795792], exact other-wheel canonical persistence.
- Before first event actual source 105 real triangle/profile certifications,
  131 swept intervals. Residual including local corrections 523
  certificates and 961 intervals; physical/rotating-envelope clearance
  independently verified. Not wholesale body terrain or whole suspension.


## Canonical next actual contact and invariants (final refined run)

**Final physical actuator variant** used for the actual next source
fraction. An earlier successful relative-speed-target comparison was
refined because it implicitly imposes a holding servo on an undriven
wheel when chassis angular speed changes. The relative-target routine
is retained only as an explicit symmetry qualification reference. Actual
actuator is canonical torque transfer with free undriven bearings.

At actual corrected end269, source air-control/zero-load force sequence
from the actual projected COM/axes and actual modeled axle means yields
horizontal drag (−.23396463527859623,−.1313735605732802)m/s², source
gravity −10.035083768676321m/s², source next observed rear axle torque
10246.68260497125Nm. Source rear equivalent speed request
29.211092650430622→36.76898092340759m/s. Equal canonical rear momentum
increments −.031743130746503256 each, total −.06348626149300651 normalized
axial momentum, exactly −10246.68260497125*(1/120)/1345.
Both front rotor canonical increments exactly **zero**; ideal undriven
rotors retain p. Total world L unchanged by internal actuator.
Actual coupled omega delta (−.021562176745418493,−.0019448053534242143,
+.038545437027844714)rad/s; source counterfactual scalar pitch reaction
.04402899919188021 retained as an observation, **not applied twice**.
After actuator actual physical rim speeds
[28.163190017852905,28.163190009292915,35.84395980224913,
37.72494854065634]m/s. Front relative speeds freely change due to body
reaction, rear difference persists; actual rear mean differs from the
old uncoupled equivalent command. Internal source-derived actuator
mechanical work +5.985443632725719J/kg, generalized work identity checked.
Discrete source force order evaluates full next equivalent actuator
once before next geometry, as the original source step. Because the
new contact occurs within that source step, later continuation must
retain that already-consumed actuator and fixed source linear-force
observation, not evaluate/apply another full source update before the
remaining step. Smoother fractional motor control is a separate future
architecture choice, not hidden within this result.

From the actual new spin-aware state, not the old chassis-only response
or original future pose, the next real rear-left physical cylinder
contact on the same original walk.glasshouse-crest triangle41673 is
resolved at total candidate time 0.008449931939442955s, **0.116598606109622ms
into actual next tick270**, analytically monotonic selected-plane first
crossing with bisection interval ≤1ns. Exact source contact point
(−55.42158991400009,4.822060292326842,153.1373700251077).
Coupled normal impulse .019348915709792597, tangent
(.00283766115459582,.00009842237062660235,.0016605992261637772);
loss .025143277155450505J/kg, two iterations, normal residual
1.1943186904728176e−7m/s, generalized contact-work residual
8.22605872308202e−15J/kg, total angular momentum residual
5.424349177234308e−17, individual rotor residual
6.5052130349130266e−18. Correction 10.000021747839641µm; genuine
positive corrected normal clearance +10µm. 211 other finite source
triangle/profile certifications (including correction) and 211 swept
intervals. Other physical wheel gaps +.03231827506529887,
+.3822619477572899,+.18353144884470987m; all four actual conservative
stock rotating rubber envelopes positive [.034397240140166485,
.3720409340986173,.0033213157035123925,.17127064836891553]m. Actual
19,927 original authored body/optical endpoint vertices sampled at same
source-event sprung pose; minima +.1283246154857105/+.7722006777623465m
(not continuous whole body terrain qualification). Maximum free-motion
energy-work residual throughout candidate 4.120386636161273e−9 J/kg;
explicit accumulated prescribed rack work −9.509091363213429e−7 J/kg;
maximum local correction 21.596292439323626µm. No unaccounted angular
momentum or velocity cap. Actual terminal center gap +.10525405062924342m,
closing −2.0193928639473877m/s, original historical pure-roll stock gate
false (no forced complete landing or fabricated axle loads).

Terminal actual new spin-aware state:
- t .008449931939442955s, COM (−54.71704528902022,5.239172778033981,
  154.43168784268636); velocity (24.77448447850239,.05757825070412616,
  13.91143811839817); total world angular momentum (.7126780014829426,
  .05635859010582982,−.8523453219442442); omega
  (.5421531186214499,.023723933680181344,−.13214194269857507).
- four canonical rotor momenta [-.11882009146451718,-.11882009146441613,
  -.14992843278788,-.15897965737446118]; actual relative rim speeds
  [28.15730362583182,28.15730361746369,35.56400751085939,
  37.71906098385491]. Energy429.6461791337244J/kg, rack
  −.0003078868806537657.
- Complete candidate tick269, actual next individual physical support
  solved within tick270, **remaining 8.216734727223712ms of tick270
  not integrated**. Do not equate this isolated source-proof candidate
  to stock tick completion; zero new live/stock ticks. The next interval
  cursor must remember next source actuator already consumed, same source
  acceleration/rack progression and actual independent physical spins.
  No original future state/force receipt applied again.

## Independent qualification

Final Swift 6.2.3 Linux optimized WMO host run GREEN. Source comparison
through 272 accepted original ticks, 10,608 binary64 pose values bit-for-bit,
matching controls, tyres, sections, wheel surface identities and flight
flags. Original active session unchanged inside new candidate invocation.
Prior exact old295 refusal preserved by earlier qualification (not
gratuitously repeated here). Final runner pinned dependency/mesh
preflight and generated combined source/overlays verified byte-identical.
No Apple SDK/GPU, IPA, device, route-complete or product claim.

256 independent aligned symmetric source motor-reaction cases: canonical
actuator's **actual** relative speed changes give source exact unclamped
reaction identity max1.8854275779522922e−16rad/s error; prescribed
original relative-target reference max1.7068052700353054e−16.
Physical canonical actuator deliberately differs from source uncoupled
requested relative speed by up to .001842568021736657m/s in these small
test deltas. 73 nonpositive drive/brake combinations dissipate mechanical
energy (max work 0). Canonical impulse per rotor verified directly;
total angular momentum unchanged.
128 varied independent asymmetric known spin contact states at the actual
source point, total energy nonincreasing and max generalized work/
momentum/rotor/symmetry residual1.7386092565629951e−13.
Two explicitly specified same-mean different individual rear split
counterexamples: at actual269 contact left/right (27.56284458,32.90357122)
and (29.06284458,31.40357122)m/s have signed circumferential slip +.75
and −.75m/s respectively, and actual coupled longitudinal friction
impulses −.00827149135 and +.00901516223. No chosen ambiguity after actual
modeled physical seed. Subsequent canonical front-drive/rear-brake test
preserves physical rear left/right difference, correct angular state and
mechanical work (new rotor p not guessed from historical mean).
Seven negative checks: unsupported front physical contact, altered
point/radius, nonunit normal, excessive depth, missing individual rotor
state, stale source handoff, and actual original old270 retained-contact
seed explicitly refused instead of pretending it is a fresh unloaded
symmetric handoff.

**Remaining true dependencies:** continuous partial-wheel support across
real adjacent terrain faces; multiple wheel/obstacle joints, front
steering contact velocity, unsprung/actual sprung vertical degrees of
freedom, slip-dependent tyre friction and differential, original
aerodynamic angular-force mapping, continuous body-terrain collision,
and ultimately safe independent return to a qualified ground owner.
No claim that the later old295 wall event is fixed or that this explains
unlocalized user recoveries.
