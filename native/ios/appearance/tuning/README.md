# Mechanical garage — value-only future-drive handoff

This is **not installed mechanical tuning** and does not change driving,
appearance, body/finish stores, a live renderer, stage, clock, physics, save
migration, Bundle ID or game UI. Existing City and Canyon runs remain
qualified stock ZXC Sport. No extra app or draw owner.

Original calculation remains the three exact `core/tuning/` Swift files
(pinned source `2bb35b1ea71b80acae63d5effbf8e616adc08274`). The editor
uses TuningSelection's typed mutations and NativeTuning.setup, not a second
solver or UI approximations. Street/Drift/Grip/Highway/Custom/ZXC Raw are
*garage presets*, distinct from Sport/Pro/Noobies handling. RAW parks saved
hardware/dials, rejects mechanical edit controls while active, and restores
them on another preset. Reset/Undo resets all mechanical settings only.
Named setup library remains separate; the new UIKit panel exposes original
presets, part/compound rows and typed adjustments with calculated readouts,
explicit Save for future drive and Cancel. It is not a live setup preview;
see `ui/README.md`.

## API usage

- `NativeGarageTuningFileStore(directory: appSupportURL)` is app-local and
  MainActor serialized. One versioned record per stable car 0...32 under
  `Highway.MechanicalGarage.v1/tune-ID.hgt`. Maximum 16,408 bytes per
  record; bounded canonical JSON with exact source/ruleset, car/revision,
  CRC-32 (accidental corruption only). No whole-profile or network storage.
  Missing genuinely absent record has revision zero/factory Street. Unknown,
  invalid, foreign, truncated, noncanonical or wrong-version records fail
  closed. CAS checks exact loaded record + value; all changed saves advance
  revision; unchanged saves do not create files. Atomic replacement, no
  cross-process lock or migration claim. No automatic deletion/repair.
- `NativeGarageTuningEditSession(store:)` opens fresh typed View; only current
  editor/generation View may preview typed part, compound, custom offset,
  dial, select preset or reset/undo. View.calculated is a setup estimate from
  existing source, not a measurement; no frame effect. SaveForFutureDrive
  persists the exact current draft and closes only on success. Cancel
  closes without writing. Another edit clears reset undo, stale views reject.
- `NativeGarageSetupHandoff.saved(vehicleID:store:)` reloads the durable
  record, validates, computes exact typed copy. This is a future fresh-drive
  request, nothing more. `status()` defaults to savedForQualification.
  A future Agent X owner may supply independently observed installed
  configuration with exact source/ruleset/selection/revision/setup, and
  current mode, physicsOwner and sessionLease identity. Only exact match
  reports installedIn. No code makes a runtime receipt from the requested
  descriptor; test observations are fixtures, not physical evidence. These
  value comparisons are not a security capability or permission token.

## Agent X boundary

The unchanged X34/X35 product does not activate this editor or install a
non-stock setup. Ashley’s disposable graph includes the three pinned original
tuning files, the three new owner files and UIKit board explicitly, with
no new entry point. The X35 exact pacing wrapper composes with the same
original X34 graph. No actual physics owner is changed. Keep the existing
`stock` gates, not pretend a non-stock record is installed. Existing
`GroundedRideFrameAdapter` retains immutable stock configuration and reset
uses that same config; City `CityVehicleSession` builds controls, tyres,
motion and contacts from stock registries, then restart reconstructs stock.
Pause/Recover/mode change must never mutate the installed setup. For actual
non-stock operation Agent X must qualify one coherent session configuration
through every relevant kernel, preserve stock bit-exact and contact behavior,
verify full original-source traces for non-stock presets and RAW, and install
only into a newly prepared/drained owner. Report an actual installed receipt
only after successful owner admission, with the current lease. No cosmetic
selection or UI-only success substitutes for that.

## Checks

`bash native/ios/appearance/tuning/tests/verify-mechanical-tuning.sh`
runs actual Swift host checks of all 33 registry values, source edit semantics,
RAW parked parts, Taxi special, stale/failed saves, real persistence/corruption,
CAS and value-only installed observation fixtures. On a Mac,
`bash native/ios/appearance/tuning/tests/verify-mechanical-tuning.sh --ios-sdk`
typechecks the exact six production Swift inputs against actual iPhoneOS SDK
(target ARM64 iOS16.0). Both scripts fail if pinned original Swift sources
change. SDK compile is not physical iPhone or tuned physics proof. Existing
source-oracle `core/tuning/tests/verify-tuning.sh` remains unchanged.
