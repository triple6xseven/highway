# Cassette & Caldera stampings

Authoring units are metres. Run from the repository root with Blender 4.3:

```sh
blender -b --python-exit-code 1 -P scripts/coachwork/sculpt.py -- src/coachwork-stampings.json
```

Append an absolute `.blend` path to save editable parts with mirror modifiers.
The script makes the lamp buckets, extractor, louver profiles, cargo fittings and formed-metal panels in Blender. It bakes compact half-body meshes for the existing car shader. Changing paint, rim or kit never needs Blender. Coordinate streams are millimetres and normals are signed 16-bit. No service loads external models or new textures.

The pickup floor is cut into the original shell in `src/cars.js`. Its Blender bed channels land on the recessed 737 mm deck; grille, axle, suspension, exhaust and kit mounts keep their registration. The wedge's pop-ups are fixed in the raised position; no switch or animation was added. Its folded V-shaped hatch shade and swept rear light bars use the same material slots as before. The pickup tailgate has a pressed recess and each corner step uses a single casting without overlapping walls.

```sh
node --test tests/coachwork-stampings.test.js
```

## ZXC Mobile: E46 GTR rear stamping

Run from the repository root with Blender 4.3:

```sh
blender -b --python-exit-code 1 -P scripts/coachwork/e46-rear.py -- src/zxc-e46-rear.json /tmp/ZXC-E46-rear.blend
blender -b --python-exit-code 1 -P scripts/coachwork/e46-rear.py -- --existing /tmp/ZXC-E46-rear.blend /tmp/e46-roundtrip.json
cmp src/zxc-e46-rear.json /tmp/e46-roundtrip.json
```

The editable .blend has five named mesh objects and editable paired mirror
modifiers. Edit the positive-X half of those objects; the exported asset
mirrors it with corrected winding when baking the existing stock body.
The mesh uses metres, joins the rear wheelhouse at body Z = 1.782 m, and
leaves headlights, tire sweep, right-side exhaust mounts and chassis
registration alone. Use the existing 13 material slots, in order, when
sculpting a replacement panel. No original reference photographs are
stored in the .blend or the exported mesh.

The asset comes from Blender triangulation in millimetres, packed by finish
with signed 16-bit normals. There is no model request, material, texture or
draw added at runtime; the wire/bake format is shared with the Cassette
and Caldera stampings. The .blend can be regenerated from the authoring
script, so it need not ship in the PWA or be committed as a binary.

## Tidal Series: Tideknife splitter / Pelagic twin diffuser

Two independent Workshop parts, not a change to any factory or Signature kit.
Select **Garage → Body → Front → Tideknife** or **Rear → Pelagic**.
The scimitar blade, raised vane, standoffs and bumper clevises are separate
surfaces. The rear forms two tapered, open bellmouths, an undertray flange
and six swept skegs. Each part is registered to the stock bumper, keeping the
rear plate and exhaust open. The open-wheel Emberjack uses two inboard front
mounts rather than a full-width fictitious bumper.

Blender builds the editable, mirrored half assemblies in metres; the game
bakes the selected two halves into the existing opaque body buffer. All
material slots resolve to existing finishes. The shape does not enter the
physics model. Generate the runtime atlas and optional editable source:

```sh
blender -b -t 1 --python-exit-code 1 -P scripts/coachwork/tidal-aero.py -- src/tidal-aero.json /tmp/Tidal.blend
node --test tests/tidal-aero.test.js
npm run build
CHROMIUM_EXECUTABLE=/path/to/chromium node tests/tidal-aero-live.mjs /tmp/tidal-shots
```

Front/rear option 5 uses bits 18/19 respectively. Components may be mixed
with all previous parts; the old byte, wing and Signature codes retain their
meaning. Unused bits and multiple spellings of a chosen part are rejected.
