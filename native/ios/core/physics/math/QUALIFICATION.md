# Explicit Node 24 reference (native practice core experiment)

Baseline: `237f315799040a341a5cd959bdc94ee889b973c4`.
Original game reference: `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
source tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`.
No game source, vehicle data, physics equations or comparison tolerances changed.

## Reproduction and cause

The original guided-full 6,560-tick Canyon command stream fails the
all-state platform-math check at tick 2,795: rear Fy
-583.6138224275234 vs JS -583.6138226229347; delta 1.9541130313882604e-7
exceeds 1.1672276452458694e-7. The earlier, first retained one-bit divergence
is terrain grade/grade force at tick 90, using the same previous station
3.7332384714569247 m. The direct original JS cosine of the argument with
IEEE word `3fc0436531b767c8` yields `3fefbdf72985d9e2` on Node v24.24.0
Linux x64 V8 13.6.233.17-node.66, whereas libc returns `...e1`.
Changing only that cosine does not fix the full trajectory.

Component substitution of source-equivalent trig showed that the route,
session body-frame/crest angle, tyre and motion sin/cos/atan/atan2 paths
together eliminate the strict breaches. This preserves continuous original
equations and exact state feedback instead of quantizing, rounding state,
tuning physics coefficients, altering source or weakening thresholds.
The adaptation uses bounded fdlibm/V8 argument reduction, separately
rounded binary64 operations and named reference semantics. The distribution
includes the original Sun Microsystems and V8 notices in V8-LICENSE.txt.

## Qualified and unqualified scope

* Only an explicitly constructed fresh standalone, clear, stock ZXC31
  Sport offline Canyon practice ride with the flight and pure-roll
  capabilities receives `node24LinuxX64`. No app/binding changes select
  this mode. Default platform semantics remain intact.
* This profile covers the exercised forward command stream: ordinary
  road angles, tyre shape/slip, body frame and integrated forward motion.
  Reverse, rendering geometry, other math functions (including
  exp/pow/hypot), other cars, modes, presets, restored states, End/dual-axis
  body contact and online remain outside this reference qualification.
  Existing explicit refusal/rollback rules are preserved.
* The direct runtime corpus is deliberately pinned to Node Linux x64 and
  checks exact IEEE words, including signed zeros and reduction boundaries;
  sin/cos have an explicit ±128-radian domain and reject outside it.
  Do not auto-select different arithmetic by host. Safari and Apple ARM64
  Node can have different math results. Apple device, Metal and actual
  touch app gates remain mandatory before the profile could be selected in
  an app build; there is no phone performance or release claim.

## Commands and evidence

Run with Swift 6.1.3, Node 24.24.0 on Linux x64:

```sh
bash native/ios/core/physics/math/tests/verify-strict-reference.sh
# Optional paired core CPU timing (not a frame/GPU benchmark):
HIGHWAY_TILTED_PROFILE=1 bash native/ios/core/physics/math/tests/verify-strict-reference.sh
# Existing platform default (strict prefix, limited diagnostic suffix):
bash native/ios/core/physics/tilted/tests/verify-tilted.sh
# Preserve the old platform-only strict negative; do not lower tolerance:
HIGHWAY_TILTED_FULL_STRICT=1 bash native/ios/core/physics/tilted/tests/verify-tilted.sh
```

Actual Linux optimized Swift direct primitive gate: 73,218 results
(20,888 atan, 20,400 atan2, 15,965 each sin/cos); 2,725 platform-libm
word differences. Actual original JS vs native strict: 10,200 ticks from
eight trajectories, 897,609 numeric leaf comparisons, max absolute
difference 9.83277459454257e-10; unchanged tolerance
`max(1e-7, abs(expected)*2e-10)`. The 6,560-tick guided trace includes all
five landings, 93 airborne rail ticks, 639 grounded body-entry ticks and
one positive-height touchdown. No suffix was discarded.
Twenty interleaved pairs of the same 6,560 commanded native ticks
(excluding oracle I/O and comparisons) gave median/p95 platform 14.967 /
25.670 ms and named reference 15.343 / 23.741 ms, on the cloud Linux CPU.
Do not infer iPhone performance or a p95 speedup from this local sample.

Apple host integration should execute the separate exact full gate
against its actual original JS runtime, without selecting an alternative
profile or weakening the tolerance:

```sh
HIGHWAY_TILTED_PINNED_REFERENCE=1 HIGHWAY_TILTED_FULL_STRICT=1 \
    bash native/ios/core/physics/tilted/tests/verify-tilted.sh
```

Discriminating negative control: a temporary, non-committed mutant replaced
only the motion component's `self.referenceTrig = referenceTrig` with
`self.referenceTrig = .platform`. With every other reference path still
active, the same actual optimized strict test failed at guided tick 2,795,
rear Fy -583.613822743922 vs -583.6138226229347
(delta 1.2098735169274732e-7 > unchanged 1.1672276452458694e-7).
The unmutated default platform strict negative still reproduced the
original numeric failure; default strict prefix remained green
(6,390 ticks, 562,328 numeric leaves). The ordinary platform route,
tire and motion component gates also passed 10,459 probes, 11,583 ticks,
and 15,642 rows respectively.
