# Current stock standalone-pass control assists candidate

**Host parity candidate, not linked to the Metal renderer or a live physics
session.** This transfers the supported part of the actual
`src/physics/assists.js` controls function at
`2bb35b1ea71b80acae63d5effbf8e616adc08274`.

All 33 current stock vehicles, current Sport, Pro and Noobies are covered.
Noobies maps onto the Sport rack path but does not receive modern Sport's
driver-authority handback. The original signed countersteer/unwind,
practice rescue, steering velocity limit, ZXC mechanical trail/split rack,
Bingo drift caster, throttle/brake/handbrake filtering and ordinary nitro
tank/empty latch are retained. The control-analog fractions are explicit.
The original 120 Hz damping gains are cached. Holding the nitro button on
empty still commands gas; releasing/braking clears the empty latch and
allows refill. A supplied overlap fraction retains original simultaneous
pedal filtering, but no line-lock detector or tire effects are implemented.

Current forward standalone pass only. Sport/Pro/Noobies selection is a
handling selector, not ranking eligibility; practice is the rescue input.
Wrong vehicle, historical/future ruleset, tuned setup, reverse mode,
City/street/Adrenaline/Highway brake-pivot modes reject instead of silently
falling into this path. Signed body longitudinal speed is allowed during
a spin; it is not the separate reverse-driving mode.

The caller supplies normalized raw command, actual prior speed/slip/heading,
body longitudinal/lateral velocity, yaw rate, lateral acceleration,
airborne/load observations and optional overlap. This never updates vehicle
pose, contact, traction force, yaw, steering targets in the world or scoring.
Malformed/nonfinite/out-of-bounds inputs are rejected atomically at the
native boundary rather than relying on JS's defensive clamp/default for
invalid command values. Only valid-domain component parity is claimed.
A future session must derive mode from actual validated game configuration;
it must not infer rank eligibility or overlap from a menu label.
The earlier drivetrain experiment excludes nonzero burnout overlap, so a
combined live solver must reject that case until qualified.

Run the standalone host gate with Node and swiftc:

```sh
sh native/ios/core/physics/assists/tests/verify-assists.sh
```

The exact original `configureDrive` and `controls` generate 42,957
component ticks across 324 scenarios, including 9,306 actual Sport vs
Noobies rack distinctions, 10,197 Pro vs Sport distinctions, both steering
signs, partial/disabled assists, loaded/unloaded and airborne inputs,
signed body spins, practice/nonpractice, low/full tank depletion, prolonged
empty button hold, and brake/release rearm. Source/profile hashes are pinned
under `tests/oracle-lock.json`. The 18.5 MB deterministic oracle is generated
locally, never bundled. Tests require exact empty latch transitions, numeric
absolute 1e-10 / relative 2e-12 tolerance for all seven outputs, and malformed
state/command/mode rejection without mutation.

JS oracle generation and a separate numerical operation-order mirror passed.
The local Linux worker has no Swift compiler; actual native compilation and
execution require macOS CI. Do not equate these scripted component traces
with a full native vehicle trajectory, player steering test or network proof.
