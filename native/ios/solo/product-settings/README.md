# Native Lab: settings consumers (Ashley, X44 overlay)

This is a post-283-source engineering candidate; the sealed build-39 recipe
is intentionally unchanged. The only modified source owners in the generated
same-app graph are UnifiedNativeModeApplication, NativeSoloMenuController
and NativeSoloSettingsPanel. No direct port, Bundle ID, shared physics, Metal
renderer, or release workflow changes.

- Existing `NativeSoloSettingsStore` and its checked App Support record are
  reused. No writes on Open, Cancel, no-op Apply, corrupt/future data, or
  stale generation. Unimplemented preferences remain byte-semantically intact.
- A single settings child may open only from the actual current attached,
  focused, drained menu. Opening revokes the launch publication, disables
  underlying menu interactions and accessibility, and focus/close revokes
  the settings draft. Closing publishes a fresh generation.
- Apply changes actual menu font and button spacing (80–110%, 5% steps, minimum
  44pt touch targets); actual next City/Canyon controller receives the shared
  SFX owner or nil. No engine creation while disabled, no effect on physics.
  Corrupt/unreadable records surface a factory fallback without overwrite.
- Camera, lens, in-drive HUD scale, quality, control layout, handling and music
  are explicitly not exposed as working toggles. They require their real
  owners' qualification. This does not claim graphical or phone parity.

Host verification: 1,887 actual checks using the existing disk store and
launch gate, 7 sizes, both effects states, 128 focus-loss cycles, 64 actual
mode-gate scopes. Three exact owner drift cases plus duplicate rejected.
Complete 284-source graph parsed with both existing product flag sets.
Apple SDK qualification is a separate workflow; physical iPhone and actual
UIKit interaction/visual acceptance remain necessary.
