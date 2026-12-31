# Tidal Switchyard: native stock Sport stage candidate

This lane reuses the authenticated unified Build51 graph. `project-source.py`
projects the original pure City stock ZXC31 controls/engine, suspension,
tyre force and signed movement arithmetic, rather than porting Canyon
or introducing a toy car. It checks the full input graph hash and changes
the old tile-owning convenience initializers and coordinate/admission
seam in the generated projection. Separate airborne and roll branches
are projected from the same authenticated force source, with the original
free-wheel brake rule, gear hold, suspension/torque exchange, and signed
City motion. Grounded upright force owners remain byte-identical. The shipped legacy City owners are
untouched. The next product overlay must use the same pure source math
without duplicate runtime definitions.

One immutable district mesh, contact field and obstacle field are owned by
one session lease. Inputs advance at 120 Hz, candidate state is not
published until terrain, controls, tyres, movement, hull response and all
four wheel samples succeed. Frames are leased to the exact committed tick.
Pause, stale tick/lease, and explicit Recover are separate. Recover retains
fuel, elapsed clock and distance, does not implicitly fire on a failed
tick. The original source mass, tyre and drivetrain constants are unchanged.
Terrain normal/curvature and ground type supply the existing force lanes.
Four sampled wheel heights determine chassis slope/bank presentation.

The convex upright collision lane reuses the original City impulse law,
but selects pressure bounds from the new geometry, not the legacy rounded
tower model. It rechecks hulls after each correction and refuses unresolved
overlap or unqualified severe tipping. Airborne wall/roof contact and dual-axis
body collision are explicitly not enabled by this free-flight qualification.
This is not a claim of complete world collision parity or actual iPhone gameplay.
There is no menu activation, GPU frame receipt, or IPA in this step.

## Separation and acceptance

The product graph overlay combines the existing qualified 318-source Folio
graph with 13 additive source files (331 total). It imports the authenticated
signed-motion kernel and the two independently named extended force branches,
not duplicate grounded force types, because the original CityVehicleControls /
CityVehicleTyres already exist in the unified product. All 318 previous inputs remain byte-identical.
The host test sends steering and brake inputs through the same owner on a
wide boulevard and narrow climb, compares repeat trajectories, verifies
fixed-time wheel contact, stale frame and retirement/recovery behavior. A
held-gas diagnostic is deliberately separate from controlled driving;
it performs a real flight and first touchdown on the authored Freight Chute
without silently limiting speed or forcing the car onto terrain.
The original pinned JavaScript air force oracle separately tests controls,
free wheels and signed world motion against native results. Host CPU tick timings exclude test-driver
navigation; they are not render FPS and not iPhone measurements. Neither
the tests nor the new graph automatically enable a menu route.


## Pavement-to-soil seam

A shared road-station right vector owns pavement and terrain verge edges.
Each outer verge is a real five-column indexed cross section with cubic
height interpolation, ending on the exact Float32 soil triangle at its toe,
not a disconnected height function. The 16 cm curb remains; the 4 m verge
removes the accidental almost-meter cliff at the outside of the pavement.
The original road graph, 20 surface defects, all 366 collision proxies,
and road station contact probes remain intact. Contact indexes the same
visible triangles and uses soil grip for the verge. On the old mesh 312 of
380 cross-seam samples exceeded 8 cm over 10 cm travel; the new mesh has
none, max 8.5 mm at the walk edge and 21.3 mm at the toe. 126336 shoulder
vertex/centroid samples additionally reject over-road raised geometry.
