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
