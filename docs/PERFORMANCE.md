# Rendering and performance

Highway uses one WebGL 2 renderer. The original modes share a road scene. Chertogi Goroda allocates a separate scene on first entry and reuses the active car, camera, lens, tyres and control surface. A pause only submits a frame when something changes.

## Visibility

The shared controller in [visibility.js](../src/visibility.js) separates where detail starts to fade from where the renderer can reuse a slot. The road solver and simulation never use graphics settings. The following distances are budgets in metres, not measurements of visual acuity.

| Layer | Near | Far | Coordinate |
| --- | ---: | ---: | --- |
| Road and major roadside objects | 284 | 428 | Station along the strip |
| Touge valley | 213 | 335 | From the camera in 3D |
| City streets and facades | 292 | 464 | From the camera in 3D |
| City skyline | 643 | 680 | Nearest periodic copy within the smaller city |

Auto filters sustained frame pressure. It eases changes over time while active. Near and Far pin the geometric range. The load controller may still reduce detail and rendering resolution. There is one frame target independent of how often the player changes these options.

- The last Wasm sample is 448 m ahead. The renderer fades the strip before that sample. Instanced palms, scenery, traffic and ramps receive scalar coverage per placement. The fragment pattern is fixed in screen space, so there is no transparency sort or additional pass. Secondary details disappear before the silhouette. The cost is a fine pattern in the transition band.
- Rear-view placements measure from the same driver as the forward view. The spawn window limits traffic coverage to 298 m. Solo Race only places a fixed ramp when its lane safety check passes 206 m ahead. It fades in from 205 m. Nearby hazard positions, simulation and collisions are unchanged.
- The city sends one extra instanced draw of simple boxes. A shader selects the nearest copy of each obstacle on the torus. Larger street tiles are culled against their true bounds. Facades converge to matching colours before disappearing. Road grain uses mipmaps and up to 4× anisotropy when supported.
- City ornament is part of the existing 160 m block meshes. The 1,024² periodic ground texture bakes static shadows and two channels of light spill. Signs use a shared 512 × 1,024 atlas. An optional point pass adds halos. Palm crowns reuse the highway model and the nearest 48 visible slots, or 22 under pressure.
- Touge chooses among 20 cached sections by camera position on the nearest lap. It prebuilds one extra nearby section per frame. A secondary curved deck closes gaps when you can see a different segment across a hairpin. The full-detail driving strip remains centred on the player.
- The original game uses one multisample target and a post-processing pass. Pressure changes are based on frame intervals, not a sensor for temperature or GPU execution time.

## Inspection

Select **Settings → View → Draw distance** and inspect `window.highwayReport().drawDistance`. The object reports budgets before frustum culling. Before district decoration, at the launch of the city runway in desktop Chromium, example frames at Eco + Near submitted 25 draws and 52,254 triangles. High + Far submitted 29 draws and 85,112 triangles. Those samples use different quality presets and viewports. They are useful to check scale, not a controlled comparison of frame times.

For a quick visual check, cross the 120 m boundary on Downhill, follow the Cedar Steps hairpin, drive through the lap line, travel north from Glassline across the map edge and inspect the same road in the mirror. Verify that lights appear through the haze and the near geometry stays put. Check actual battery life, thermal behaviour and long sessions on physical phones.
