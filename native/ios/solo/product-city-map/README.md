# Original City atlas in Native Lab (candidate Build 47)

The actual City Expanded HUD gets a Map action. It parks the current
simulation, revokes driving input/audio, and captures the real committed
position, heading, tick and authenticated resident footprint. The map is
read-only: Close returns to the paused stage, with explicit Resume
required, and cannot teleport, collect, start challenges, or reopen
on focus loss. No new mode, renderer, timer, save or resource schema.
This is the original map's public geography, not a fully ported City.

The exact pinned web source 9c9b6057 (native physical reference) generates
45 road polylines / 449 vertices from actual roads() SVG; 45 reef
vertices, five trails, three bypasses and 19 public names. Original
district, biome and Vista names and colors, including Windglass Reach,
Copper Canopy and Moonchalk Basin. Nearby/whole-city and district/biome
views, current actual vehicle arrow in landscape, and explicit
highlight of the current native 36-owner qualified archive. Unqualified
geography is dimmed; qualification is not a promise that every road or
object is playable. No hidden pickups, challenge pins, pass entrances,
guidance, route hints, or fabricated new biomes.

The 9.3 kB immutable generated map is decoded lazily on first opening.
CoreGraphics draws only when the paused UIView's layout or view option
changes; no periodic rendering or GPU allocations while driving.
Uses the existing presentation scale and one stage lifecycle.

- Exact base Build46 graph 4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a.
- Graph 314 Swift sources 09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef. Only existing City Expanded controller owner changes, 3 new source files.
- Source/host: 4,921 exact projected positions, 9,842 original district/pocket
  comparisons, 9,842 viewport checks, 776 refusals and 70 non-overlapping
  landscape layouts (44pt Close). Real Stage parked-state/old-run
  controls regression at the already authenticated 120-tick paused route in source-host (no second input recipe). No physical iPhone claim.
- Disposable actual UIKit simulator component: two landscape safe-area
  sizes, four image states, three actual controls, exact same UI source.
  No test app IPA is delivered. Apple package is gated on successful
  exact Build46 and source + UIKit checks; same 94 resources, Metal 13
  libraries/47 AIR iOS16 and same unsigned Native Lab Bundle ID.
- On XS Max: City Expanded → Map, zoom and switch Biomes, Close.
  Check the actual car stays parked and Resume is explicit.
  All hidden discovery locations remain unmarked.

This adds the public map to City Expanded only; legacy bounded City,
online, actual teleport, guide navigation and pass integration remain
separate. No web/direct-port/main changes.
