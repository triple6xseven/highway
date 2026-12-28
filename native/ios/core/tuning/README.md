# Native current garage tuning candidate

**Not linked to the initial Metal ZXC renderer, not a complete driving
solver, and not an installed garage UI.** This transfers the typed setup
calculation and tuning-selection value transitions of
`src/physics/profiles.js` and `src/physics/upgrade-parts.js`, pinned at
`2bb35b1ea71b80acae63d5effbf8e616adc08274`.

- All 33 current stock registry entries; Street/Drift/Grip/Highway and
  seven integer custom offsets; normalized V1/V2 configuration shapes.
- All existing compound choices, five staged upgrades and ten advanced
  integer dials. Stock/zero fields are deliberately omitted as in the
  original save format. Unknown fields, explicit null fields, malformed
  shapes, out-of-range values and V1 workshop fields reject; no fallback.
- ZXC ID31 exclusive Raw preset retains the exact ZXC2 setup, parking
  existing custom/hardware/dial choices while selected. Switching back
  applies the stored choices. Taxi ID32 Race engine selects the exact
  original special powertrain; it does not approximate a stock torque
  multiplier. The source's split-drift compound correction is retained.
- Value edits preserve named/custom slots and promote to V2 only for
  Raw/hardware/dials as the web implementation does.
- Current ruleset only. Historical/archived flags, model ID fallback and
  concurrent save migration are outside this module; the stock drivetrain
  experiment remains stock-only until a separately qualified integration.

The generated stock data includes every authored setup field, including
optional flags and text, from actual `getSetup(id, null)`,
`getSetup(31, Raw)`, and `getSetup(32, Street + engine 3)`. The last
capture includes the original engine-stage multiplication; applying other
independent modifiers skips reapplying that multiplier. Callers provide
validated choices, never arbitrary torque/gear/force values.

Run the host-native gate with Node and swiftc:

```sh
sh native/ios/core/tuning/tests/verify-tuning.sh
```

The original JS functions generate 4,095 positive setup and normalization
witnesses, 420 negative inputs, and 46 exact selection-edit transitions.
Coverage spans every car, both format versions, all named presets,
custom boundaries, all parts and dials separately, deterministic combined
settings, ZXC Raw parking/reattachment and special Taxi/tyre corrections.
Tests compare all fields and optional presence, exact integer horsepower
and selector values, and floating setup values within absolute 1e-10 or
relative 2e-12 tolerance. Stock setup remains unchanged after edits.
Source and generated registry hashes are pinned in `tests/oracle-lock.json`;
the 5.8 MB deterministic oracle is generated locally, never bundled.

JS fixture generation and a separate numerical operation-order mirror
matched. The local Linux computer has no Swift compiler; actual native
parity and compiler evidence must come from macOS CI. Do not equate this
setup calculation with playable handling, tuning UI or leaderboard parity.
