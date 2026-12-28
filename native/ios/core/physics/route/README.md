# Canyon / Midnight Touge analytical route (pre-integration)

This component supplies the original standalone downhill road context for a
future native physics solver. It pins `2bb35b1ea71b80acae63d5effbf8e616adc08274`:
`mountainSampler(0)` and `tougeCourse(1,0)`, Canyon (Midnight Touge), route
index 0, layout 1, course version 4, direction +1, length 2,400 m and
half-width 6.4 m. `StockPassMode` must already have validated current,
standalone stock Sport/Pro/Noobies, without reverse, burn, special local
boost, overdrive or City mode. Other directions, layouts, route indexes,
versions, legacy rulesets and banked/divided routes are explicitly refused.

This is not new geometry, vehicle dynamics, terrain/collision integration,
visual scenery, a complete run, or an app feature activation.

## Exact route representation

- The original 25 authored heading knots and cubic smoothstep formula,
  analytical curvature (first bearing derivative), absolute height profile,
  grade and vertical curvature with all three original harmonics and five
  rounded crests. Crest onset uses the original strict `<` boundary. No
  height, curvature or heading is differentiated/interpolated from the
  renderer's 2 m reference fixture.
- The original midpoint-integrated 0.5 m internal horizontal centreline:
  **4,801 x/z pairs, 76,816 bytes** of original Float64 words. This is emitted
  as base64 in `CanyonRouteData.generated.swift`, decoded once to immutable
  native Doubles without decimal conversion. Committed table SHA-256:
  `d7c7848e9a098e948e29c542ad96064017c66354919731c17e22928562613d8c`.
  The table is shared, not built every simulation tick. Original floor/lap
  translation, last-row interpolation clamp and lateral offset are retained.
- +X right at heading zero, +Y up, -Z forward. Positive heading turns toward
  +X. Road-relative offset is toward `(cos(heading),0,sin(heading))`.
  Centreline height drops 139.2 m in the first lap. Bank/cross-slope/twist
  are exactly zero for this particular unbanked route; normal follows
  the original `surface` contact-frame convention: +x right, +z forward.
- Floor-based phase (not modulo remainder) and translated extended
  centreline are valid at negative station and beyond the finish. This is
  needed for previous-stage/next-stage probes and world projection. It does
  **not** wrap or clamp gameplay progress; race completion and collision
  response remain outside this adapter. Input station ±10,000,000 m and
  lateral ±10,000 m are a deliberate finite safety domain, not a road-size
  or progress limit. Nonfinite/out-of-domain inputs are refused, not clipped.

## API

`CanyonPassRoute(mode:index:layout:direction:version:)` requires the shared
validated `StockPassMode` from the drivetrain; scope is still stock-only.
`context(at:)` provides analytical heading (rad), curvature (1/m), height
(m), grade (dy/ds) and vertical curvature (d²y/ds²), bank and cross-slope to
the future solver in one query. Scalar methods expose the same functions
for narrow queries (e.g. crest height before/after). `surface(at:lateral:)`
returns original unbanked contact height/grade/vertical/normal fields, and
`corridor(at:lateral:)` returns the single flat `[-6.4,6.4]` corridor and
lane 0, without performing rail collision. `point(at:lateral:)` uses the
original full-resolution internal centreline and analytical elevation for
physical station-to-world projection. No per-tick render asset lookup.
All methods reject invalid numerical inputs; only immutable data is shared.

## Source evidence and native gate

```sh
node native/ios/core/physics/route/tests/generate-route-oracle.mjs --check /tmp/canyon-oracle.json
sh native/ios/core/physics/route/tests/verify-route.sh
```

The generator archives the exact committed `src` tree. It runs the original
JS sampler, extracts the actual 25 knots and 5 private crest literals,
checks course identity, and records the exact source blobs and full source
`src` tree hash. A shallow checkout can use HEAD only if that whole tree
matches the pin. The committed table remains bit-identical; `--check`
verifies its hash and the complete generated Swift hash. A regenerated JS
original on another host may differ only by libm rounding (≤1 nm at every
half-metre x/z table row); the original committed words are still the native
reference. `--write` is explicit regeneration from the pin and must not be
used to replace qualified table bytes merely because another host's libm
rounding differs. The ~6.2 MB oracle JSON is generated locally, not committed
or bundled.

Oracle checks cover **4,801 exact table rows** and **10,459 probe rows**:
all half-metre centre knots, 4,800 interior centre/edge probes, 150 bearing
knot before/at/after probes, 45 crest center/boundary probes, 147 translated
lap seam/boundary probes, four finite-domain edge probes and 512 seeded
station/lateral samples. For each probe the actual original `tougeCourse`
and `mountainSampler` outputs agree. Native checks compare every original
centreline word bit-exactly, and analytical values/formulas, scalar/combined
queries, world projection, surface normals and corridor against the oracle
with 1e-10 absolute or 2e-12 relative numeric tolerance (libm only). Negative
checks cover unsupported mode/geometry and nonfinite/oversize inputs. No
pitch/roll, rail collision, surface weather or progress code has migrated in
this component, and the 2 m display fixture is unchanged.

Original JS generation on Linux was repeated byte-identically, including
full and fresh shallow checkout; Swift host checks require macOS CI because
`swiftc` is unavailable here. No claim of passing native parity, complete
native driving, or physical iPhone performance until those gates run.
