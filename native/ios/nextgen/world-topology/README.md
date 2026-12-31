# Tidal Switchyard · native district topology

![Top-down authoring study](review/tidal-switchyard.svg)

An original metre-scale district for the unified Native Lab; not copied Web tiles and not a new game target. Stable identity is **(district ID, authored local ID)**, never array position. No relation to the positions or save IDs of the shipped City is implied.

From the west signal to the east gate the waterfront boulevard follows a **500 m**, wide turning line; the narrower glasshouse terraces take **590 m** around a switchback; crossing the freight market takes **639 m**, with a choice at the central spindle. From the foundry, drivers can instead enter a single-direction freight chute. Seven junctions and ten cubic road corridors support 19 legal directions. The original source includes five curb-facing sites: tidal steps, a freight weighhouse arcade, a brick kiln yard, a glasshouse terrace and a signal garden. The diagram shows reserved footprints, **not** constructed 3D assets, live pedestrians or an in-game screenshot.

### Integration

1. Build `let district = HATidalSwitchyard.district(); let graph = try HAWorldTopology(district)` at content import or load, **not during drawing**. No third-party dependencies. Coordinates use plan x,z; +z is north here. If City coordinates differ, apply one district transform to *all* outputs.
2. Bake one road strip for each `district.roads` entry; `width` is full carriageway width. `graph.length(of:)` and `graph.pose(on:meters:)` sample the common source in either legal direction. Station is centreline distance in metres (64-chord map to cubic parameter), not elapsed time. Pose contains unit forward direction; supply height/crossfall separately, not by perturbing the visible road independently of physics.
3. `graph.outgoing(from:)` enumerates legal directed arcs. `graph.turn(from:to:)` supplies an optional smooth intersection connector and symmetric trim distance in metres; it begins/ends on the actual trimmed roads with matching directions. Connectors are advisory routing geometry, not an assist or a physics override. `routeLength` is the untrimmed centreline distance via junctions.
4. `graph.frontages` has stable parcel/landmark IDs and oriented road-clear footprints. Use these as land-use/asset anchors. Mount the player's contact geometry and scenery only after seam, collision and sightline acceptance in the actual native City renderer; this module does not mount itself.

Validation rejects duplicate/broken IDs, invalid control points, dead ends, forced U-turns, disconnected/one-way-trapped graphs, ambiguous departures, undeclared at-grade crossings, and frontage footprints colliding with roads/other parcels. Intersection/clearance checks use a 64-segment authoring approximation per curve; they are not a general bridge/layer solver or exact mesh collision. Construction does bounded *per pair* geometry work; cache or cook the district independently, do not validate hundreds of districts inside a frame. Interior sampling performs a fixed-table binary search, not a per-frame mesh rebuild. IDs, street shapes, direction permissions and footprints can be revised independently of the handling model; no qualified Sport math or save data is touched.

### Reproduce

From this directory:

```sh
swiftc -O WorldTopology.swift TidalSwitchyard.swift tests/main.swift -o /tmp/ha-topology && /tmp/ha-topology
swiftc WorldTopology.swift TidalSwitchyard.swift tests/review/PlanPreview.swift -o /tmp/ha-plan && /tmp/ha-plan > /tmp/tidal-switchyard.svg
```

Source qualification on Linux Swift: 3,497 assertions including both legal directions, 35 junction connectors, rejection of a deliberately unregistered crossing and colliding parcels. This is not an Apple GPU / iPhone runtime or FPS result. Rollback: stop consuming this immutable district and retain the prior City catalogue; no persistent-state migration.
