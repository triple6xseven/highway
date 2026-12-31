# Asterion damage: exact raster diagnosis

The prior Apple run 52827605156 stopped at 2 changed pre-contact
color pixels (zero depth changes, exact physical and camera values)
for Marble Arcade. Do not waive that gate or repeat the exact same
expensive experiment. This separate diagnostic addresses what that
measurement could not distinguish.

- Keep prior 305-input damage graph and source-driven physics. Only
  add a test-flagged method to the actual original facade encoder.
- Independently recreate the live Stage, GPU owner AND mutable appearance
  selection for A, repeated A, and intact B. Two selected ticks per route,
  identical source state/camera/material selection/ordered facade rows and
  source matrices. Original input is driven through the Stage throughout.
- Render full scene and the same complete facade rows to separate cleared
  targets in one command, using the same actual shader/geometry/draw order.
  Report exact full/isolated color and depth differences; list differing
  pixel coordinates/packed words for A/A, pre-contact and outside-mask A/B.
- Require bit-exact A/A and pre-contact A/B in BOTH targets, and visible
  post-contact color+depth differences in the isolated facade and normal
  full scene with no full-scene differences beyond the isolated mask.
  Reject discrepancies; report both routes before deciding strict success.
  No tolerance relaxation, no new app, no new IPA, no gameplay activation.
- Prior source 1,409 actual damage drive ticks and both geometry packs
  already qualified independently. Do not rerun those same costly source
  tests solely to diagnose a raster issue. This graph has one test-only
  source owner addition, digest
  38ea3cdd530e79420dff554e37e04bea4fa190cc60179773138e3f192d9c6822.
  Actual Apple results pending. Even a strict pass does not prove a
  continuous drive from Orbital into the two additional tiles.
