# Current stock standalone pass physics components

**Development candidate, not linked to the first Metal reference renderer.**
This transfers the original current `TickClock` and automatic drivetrain
component, not the complete driving simulation or multiplayer compatibility.

Reference source: `2bb35b1ea71b80acae63d5effbf8e616adc08274`. The current
input ruleset and exact stock setup values are generated from
`src/physics/version.js` and `getSetup(id, null)`; see the pinned source
and generated data hashes under `tests/oracle-lock.json`. All 33 current
stock vehicles, current Sport, Pro and Noobies are covered. Noobies keeps
Sport drivetrain calculations. Unknown IDs, modes, historical rulesets,
tunes, City/street torque, reverse, burn, special solo nitro and overdrive
are rejected rather than approximated. No tuning is implemented here.

The driver supplies **filtered** boost/nitro, airborne condition and signed
front/rear wheel and body longitudinal speeds in m/s. One step updates
rpm, gear, shift hold, turbo, engine torque (N*m), axle torque (N*m) and
engine overrun (N). It does not own the pedal filter, suspension, tyre
forces, brake friction, tilt, airborne trajectory, scoring or vehicle pose.
The outer solver must supply those through separately qualified components.
Do not present a scripted input component test as a playable native drive.

Run on a macOS host with Node and swiftc:

```sh
sh native/ios/core/physics/tests/verify-physics.sh
```

This independently regenerates 20,790 component-step witnesses (33 vehicles
× 3 presets × 210 steps), 487 interpolated torque-curve samples and 1,401
clock operations from the actual JS files, including explicit launch,
wheelspin, shift hold, limit cuts, airborne shift inhibition, closed-pedal
overrun, nitro and interruption/reset cases. The native test checks exact
gear and clock integer counts, all floating channels with absolute
1e-8 / relative 2e-12 tolerance, and rejection without state mutation.
The oracle is local, ephemeral and does not enter the app or network.
A changed source file fails the pinned check; intentionally update and
re-qualify the reference rather than silently blessing unrelated drift.

Current environment has no Swift compiler. JS reference generation is
verified, while native compiler and parity execution need macOS CI.
