# Highway native: creative rebuild, not a byte-for-byte Web port

Decision after the Dec 31 playtest: preserve the *valuable* parts of
Highway Afterglow, abandon accidental Web architecture/design restrictions.
Continue the same Native Lab application (existing bundle ID, exactly
three editions: Web, direct iOS and Native Lab), not a fourth game or
an engine rewrite. Build51 remains a verified rollback point. Existing
Sport physics, car/tuning data, saves, approved custom gamepad speedometer,
and original Afterglow identity remain stable. New graph, terrain, materials,
lighting and interface are independent authored presentation/resource
contracts; no existing physics or online permission is silently changed.

## Design direction

- A real 450 m-scale waterfront/freight/orchard district, **Tidal Switchyard**,
  rather than another square. Curving arterial, short market route, climbing
  scenic route, shared junctions and pedestrian frontages with individual
  landmarks. Route choices should affect braking, sight lines, traction
  and exploration rather than repeated full throttle. No forced U-turns
  or dead-end streets. The plan is original authored geometry.
- Distinct lighting: warm low sun, cool sky fill, physically based material
  response, stable two-band sun shadows, no candy neon everywhere. Keep
  Afterglow's dusk palette, establish visual hierarchy in daylight and night.
  Materials, terrain and shadows remain independent of Sport simulation.
- Smooth spatial biomes, never cell by cell palette changes. Author transition
  corridors, road-side parcels, trees and unique landmark outlines. No
  unnecessary smoothness in road geometry: visible and contact roughness
  share one bounded source profile (including wear and repair), with actual
  crest transitions and slope-corrected normals. New contacts must be
  qualified against existing Sport behaviour and collision source before
  switching gameplay.
- Route Folio: original understated asphalt/paper/brass visual language
  with a route-book landscape hierarchy, not identical rounded neon tiles.
  Keep actual play/garage actions, settings, two-thumb accessibility,
  PS custom gauge, saves, orbit on part change, and original category
  choices. Staged UIKit patch targets exactly Build51.
- Explicit quality profiles. Asset budgets use a deterministic streaming
  admission owner; unchanged preset isn't silently reduced. Render-only
  LOD does not affect collision/vehicle physics. Preload by route/speed,
  immutable GPU assets, terminal receipts and release fences; no blocking
  storage in a frame. Current City remains slow (~30 FPS on XS Max); the
  evidence bar remains actual same-device frame pacing and sustained thermals.

## Current deliverables

Separate native source modules and optimized host tests in this directory:

| Module | Responsibility |
|---|---|
| world-topology | 7 junctions, 10 authored roads, 5 pedestrian parcels, 3 meaningful routes, legal tangent-continuous turns |
| road-surface | immutable C² height/grade/bank/defect profile and verified adaptive mesh |
| biomes | continuous spatial material/fog/sky transition weights |
| lighting | linear material model, tone map, directional shadow pages and actual Apple oracle |
| interface | original Route Folio layout/token model + exact Build51 menu/garage owner overlay |
| streaming | budgeted render resource lifetime independent of physics |
| district | integrated real indexed district geometry from graph/surface/biomes, route view and actual shadow Metal qualification |

This is not a copy of the old Web city. The integrated district is a
**design vertical slice**, not a released playable map: road charts have
stable IDs, soil/apron/pedestrian paths and landmark geometry are source-authored,
but world collision installation, district streaming, vehicle insertion and
navigation must be tied into the actual Stage before game admission. The
first lighting shader runs a separate real offscreen preview using the
same authored mesh; shadow on/off pairs must prove geometry-depth equality
and real pixel differences, no invented FPS. No new application, no
physical-iPhone claim. Existing scene and source gameplay remain untouched.

## Migration order

1. Build and inspect actual district captures. Check bounds, all mouths and
   material seams; refine landmarks and pedestrian zoning in context. Keep
   author mesh distinct from render LOD and collision representation.
2. Install new road chart + physical world adapter on one controlled route,
   proving no penetration or missing support, existing handling unchanged
   under identical surface inputs; test road defects as real tyre contact,
   not merely texture circles. Add collision proxies with stable IDs.
3. Admit native district in the existing mode owner, with actual async
   assets, bounded section upload and release, and new lighting variant.
   Validate actual XS Max physical memory, frame age, p95/p99 and thermal soak.
4. Qualify new UI on the existing UIKit target and physical landscape,
   preserving saved controls and custom gauge. No forced new settings on
   existing users. Preserve legacy rollback route during transition.
5. Expand authored districts in vertical slices only. Online uses existing
   authenticated protocol semantics and separate live parity qualification.
   Do not automatically copy content simply because it exists in Web.

### Second vertical-slice iteration (after actual Apple render)
The first actual Apple render (run 53031524861) showed two specific
problems: receiver-plane shadow acne on the road and indeed unacceptably
sparse fabric. These aren't hidden behind a screenshot quality claim.
Follow-up adds receiver-plane tap depth gradients (same 4 PCF taps,
same depth atlas size) and a controlled old/new shadow comparison on the
*same* newly authored geometry. 68 additional distinct tested parcel
placements (road envelope and OBB exclusion), 84 trees, waterfront roofs,
freight-market windows/awnings, garden/terrace spaces and world-space
band-limited material grain. Retains the exact contact road chart lattice.
The prototype's full precompiled mesh size is measured separately from
runtime streaming; do not activate the whole scene in a game without
section budgets/fences and collision proxies. This is still a visual
qualification candidate, not an installed map or finished art.
