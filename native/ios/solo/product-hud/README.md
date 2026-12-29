# Native Lab: driving HUD consumers

Post-settings engineering overlay, applied only to the same unified Native Lab
285-source candidate. The earlier 283-source build 39 recipe remains sealed.

The persisted 80–110% interface choice is handed to City and Canyon before
their views, stage resources or physical touches are attached. City scales its
actual top HUD, column spacing and type. Canyon scales its existing plates,
button dimensions, telemetry and labels, retaining its original measured
geometry and optional sibling placement checks. Existing seven control labels
scale without resizing their physical targets; handbrake/Nitro labels cap at
100% as in the original chrome policy. All actionable chrome retains at least
44 points. Factory 100% preserves authored dimensions and typography.

No UIView/CALayer transform, Metal viewport, input coordinate conversion,
ArrowSurfaceLayout, dispatch, solver, camera or frame pacing change. Actual
measured HUD rectangles still participate in the existing safe-area layout
admission, and no preference mutates a live run. City and Canyon physical
controls, gestures and focus/retirement continue using their existing owners.

Verification: 7 sizes × 9 landscape point-space screen models and 3 measured-
envelope scenarios produce 189 arrangements via the original actual
NativeArrowSurfaceLayout. 8,908 assertions cover all seven targets, minimum
44pt, overlaps, hits, thumb control and fixed coordinate layouts. These are
modeled HUD rectangles, not UIKit screenshot measurements. Source pins reject
five modified owner inputs plus duplicate owner; legacy Stage branch, actual
input geometry/dispatch/bindings/renderer are unchanged. Both compiler flags
are lexically checked across 285 native sources. Apple SDK qualification is a
separate job; actual on-screen rendering and physical iPhone acceptance remain.
