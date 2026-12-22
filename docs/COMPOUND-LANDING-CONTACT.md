# Compound landing: simulation versus visible contact

A complete half-turn about both local axes leaves the wheels facing the road. The old display still added the height of an inverted roof from just the roll angle. In Arcade this made a car hover above a sloping ribbon even after the simulation registered the landing.

## Reproduction

`node tests/arcade-jump-visual.mjs . /tmp/compound.json --compound-contact --hz=90,60`

This enters Arcade through the menu and drives the real game loop. It seeds the approach to the first ramp (seed 321, 85 m/s, yaw 1.05, lateral offset .72 m); neither spin nor either body angle is injected. It checks every shell vertex and all four rendered wheel instances at touchdown against the road's actual slope. On the 90 Hz baseline, for eight consecutive frames with both axes inverted the minimum gap on the already-landed car was 0.79–1.08 m. The revised path touches the slope on those frames. No integrator changes or record migrations.

`node --test tests/tumble-ground-support.test.js` checks real rotating wheels, fitted geometry, sprung pitch/roll, grade, crossfall and yaw on four models, both stock and modified. The display caches one sparse spatial index per body mesh; empty cells are skipped, the surviving cells use actual vertices, and the wheel uses the convex radial outline of its equipped geometry. A stopped car reuses its last supporting vertex/direction. The normal driving path skips all of this.

## Separate solver observation (not changed)

Published `...-drive3-end2` switches from lower to upper axle length at pitch ±π/2. For Nightclaw (29), roll zero and closing speed 2 m/s, `endTouches(p,setup,.9773,2)` goes from true just before +π/2 to false just after it (use ±0.000001 rad). The ground-relative support transitions from 1.12871 m to 0.82589 m. Fixing this **physical** discontinuity requires a separately versioned input integrator with archived end2 golden trajectories. It is not the meter-high rendered hover or a change to any archived trajectory. See [the separate support2 solver contract](CONTACT-SUPPORT-VERSION.md) for the versioned correction.
