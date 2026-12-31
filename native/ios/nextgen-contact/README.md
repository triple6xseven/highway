# Tidal Switchyard native contact integration boundary

World-space contact uses the authored cubic road graph, the identical
AfterglowRoadSurface height + derivative sampled in visible mesh
construction, and an immutable 8m spatial index. Analytic projection
returns stable road ID/feature ID, station and lateral position, absolute
height and world-space unit normal. Small authored bumps and potholes are
not visual-only textures. Junction/raised pavement/soil support is taken
from **actual compiled floor triangles**, not an arbitrary flat fallback.
Return nil out of world or on invalid input. Decorative volumes are not
silently treated as floors; separate wall/prop collision records are authored at emission.

TidalWorldSurface is pure immutable read-only geometry, constructed at
load time. Buckets are bounded and group by stable road order. A query
evaluates the closest segment of each adjacent road so a narrow nearby
centreline does not suppress valid wide-road support. Refines station in
a bounded interval, maps local derivative through curvature-adjusted road
basis, checks width and end trim. Floor mesh excludes facade/roof triangles
and vertical curb walls. Before gameplay activation, the new physical
adapter must own contact and collision in the actual native Stage; derive
the existing FloorSupport gradient gx=-normal.x/normal.y,
gz=-normal.z/normal.y only from an admitted surface. Check world-space
collision proxies, wheel four-point support, suspension, grip and
recovery using existing Sport integrator. Do not copy the Web block grid
or alter tyre/assist constants merely to make this district playable.

The coordinate query and host proof do not themselves grant a native
driving lease, render a frame, enable online or produce an IPA.


## Authored physical intent

TidalDistrictMesh emits stable geometry-owned obstacles for solid building
bodies, raised lot platforms, benches, pole fixtures, and tapering tree
trunks. Each records the exact source index range. Windows, leaves, roof
ornament and awnings are intentionally not registered as walls. The immutable
TidalObstacleField compiles a bounded 8 m grid and tests actual oriented
convex outlines (not enclosing boxes for rotated shapes or blanket parcels),
with vertical overlap and explicit low-step support. No impulse, destructible
ledger, roof/flight contacts, or gameplay admission is asserted by this
geometry-only test. A reusable hit buffer and first-overlapping-cell rule
avoid allocating a candidate set and returning duplicate strikes.

Checks compare every registered mesh index against the analytic proxy,
verify each solid and platform independently, reject positions above the
shape and outside its outline, and drive the stock-body footprint along all
ten road strips and seven junctions. Existing road chart checks remain
unchanged. The next step is a Stage-owned lease over these immutable
resources, four wheel samples and the existing Sport movement/impact owner.
