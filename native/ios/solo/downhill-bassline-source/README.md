# Bassline Highway, route16 — actual original source, grounded and two-ramp aerial boundary, visual-only environment

Exact source revision `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
source tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`.
No repo, shared adapter, runtime, native force, native flight, Trial/PB,
renderer or product change. All material is independently generated from the
actual authorized original source. No music, audio, waveform, melody,
recording, track, lyrics, analyser output or sound signal is fetched,
extracted, generated, reconstructed or played.

## Physical source identity and C2 ramp geometry

Bassline Highway is original ridge16, index 16, layout 2, downhill
direction 1, course version 4, stable route `downhill/16/layout2/1`.
It is a 2400 m, 24.8 m wide, visually six-lane expressway but exactly ONE
physical unbanked undivided corridor, half-width 12.4 m. Original drop
104.8 m; 15 heading knots, four authored vertical harmonics, five crests.
Exact terminal translation [178.31925755154262,-104.8,-2241.8588169111244].
4,801 centerline bit rows, 1,201 Float32 render rows, 10,399 source probes
and 750 extra dense source ramp probes.

Two real original rounded polynomial crests:
- s=770, radius 24 m, amplitude 1.20 m, exact support [746,794].
- s=1460, radius 22 m, amplitude 1.0 m, exact support [1438,1482].

The crest contribution to height, grade and vertical is zero outside or on
the C2 support edges. Independent polynomial evaluation agrees with the
actual sampled original source. The dense sampled minimum negative
vertical terms imply minimum sampled lift thresholds about 29.1379 and
29.0688 m/s respectively; conservative continuous route-wide speed
lower bound is 28.8926647051157 m/s. These are actual derivative bounds,
not a separate artificial ramp/collider. In all four actual source
tapes, `race.ramps` remained empty. The original generic unbanked
`driveCourse -> passCrest` consumes the source authored departure grade
and vertical, the actual post-wheel speed and support, and arriving
height/grade. This route's sharp but continuous authored crests genuinely
invoke that existing branch.

## Four actual original digital stock trajectories

Original source instance, stock ZXC 31 / sport / clear / standalone
Practice, fixed 120 Hz, seed 668; no pose/state injection. All command
fields are genuine held-key digital values (steer -1/0/1, throttle/brake
0/1, handbrake 0, nitro Boolean). The source controller uses only present
state and known route geometry. The calibration plan was frozen before
full recorded tapes. A fresh uninstrumented original twin matches every
step of the actual observed original game. A passive source guardrail
observer records the actual state AFTER original wheel/crest transaction
and BEFORE original rail contact, invokes the original method unchanged,
and checks that observed final state matches the untouched twin.

| source digital drive | physical ticks to s>=2500 | seam tick | hits / touched ticks | actual air ticks |
|---|---:|---:|---:|---:|
| clean | 11159 | 10717 | 0 / 0 | 0 |
| tight-rail | 11253 | 10811 | 1 / 1 (first 8888) | 0 |
| high-speed-grounded | 8476 | 8167 | 0 / 0 | 0 |
| high-speed-ramp-air | 7912 | 7603 | 0 / 0 | 196 |

Total 38,800 original source ticks, 30,888 through the three complete
grounded source drives. The third genuinely reaches 39.1286 m/s outside
the ramps and slows before the crests. Its actual maximum local upward
demand is 8.262707835862336 m/s² (<10.5948); it remains grounded. Do not
reject this exact conservative trajectory solely because its OVERALL
maximum speed exceeds the global all-stations conservative speed bound:
a future native proof has to compare every actual departure vertical,
post-wheel speed, support and would-lift witness, still fail-closed.

The fourth source drive genuinely leaves the road twice, without a rail
hit. At first takeoff tick **2532** (prior source committed tick 2531):
departure s=763.6314198530141, original departure grade
0.017875506010836588, vertical -0.007511454577944927, actual pre-rail
post-wheel speed 38.746455109742804 m/s, support 0, actual normal
acceleration -11.27685499471954 m/s² (less than -1.08*9.81). Source
airY=0.003142038109101835 and airV=0.9808624912128177 on that real tick.
It lands at tick 2633, station 796.3903868769937, peak 0.8628334291914516 m,
101 airborne ticks. Second takeoff tick 4673, s=1454.4018392676917, lands
4768 at s=1484.9682003020646, peak 0.7662124957275764 m, 95 airborne ticks.
Original landing counter=2. Source landing touch speeds 5.358790709 /
4.879257784 m/s. Small original residual roll max 0.006114 radians,
no end-over rotation. The `rolled` counter in the raw tape counts ANY
nonzero roll, not a crash or rollover.

AERIAL-RAMP-BOUNDARY.json preserves the actual source first event,
full source before/after/pre-rail states for both lifts and touchdowns,
exact command prefix hashes, and the proposed future grounded-refusal
test boundary attempted2532/committed2531. That last native boundary is
explicitly a **hypothesis**, not verified native output. The code does
not admit or implement native flight. The existing generic layout2
grounded gate remains unchanged. Any transfer must separately qualify
the exact 3 grounded tapes and compare atomic refusal to the actual air
source prefix before reconsidering flight, backing, pure-roll or Trial/PB.

## Actual authored VISUAL environment (silent / zero analyser inputs)

Actual original Three r187 geometry and visual shaders, source Canyon
baseline reproduced byte-for-byte before the new route was exported.
Original source scene is not a generic day/night road or another route.
20 original sections, 108,424 body vertices / 104,340 triangles, 64
halo points, 108,424 exact raw uint8 body visual tags (158 distinct
values), 819 far vertices / 990 far triangles, 2,457 normalized signed
int8 far-fold bytes (144 nonzero hinge vertices). 985,114 packed
coordinate/index/window words independently decoded against original
actual geometry, along with all 110,881 typed extra bytes. The original
legacy skyline meshes are hidden; **zero** legacy skyline triangles are
packed. Far anchor.w is a register/bin/material/station-fraction visual
TAG, NOT a wet flag. The real distant owner is transparent force-single-
pass, depth-tested, order -100, alpha fade 392–505 m. Exact 12 anchor
positions and tags, actual normalized hinge offsets; conservative
visual-animation envelope bound from bounded shader uniforms recorded
separately, not a fabricated GPU render.

Additional independently decoded visual geometry, actual source owners
and shader inputs:
- Four original integrated meter displays at s=64,664,1364,2012:
  512 vertices, 256 triangles, no music input. Actual body overhead
  clearance source ray about 9.84 m at all four.
- Actual kinetic sculpture layer: 4,780 vertices / 4,800 triangles,
  30 source anchors; minimum conservative horizontal clearance from
  physical deck 14.9 m. Three original high-detail visual instrument
  kits (tower 3,336 / 5,264; ribbon 2,892 / 4,992; crystal 4,524 / 5,764
  vertices/triangles); original owner exact instancing/visibility on
  five views and tiers.
- Original purely visual ribbon/soundfield geometry 7,200 vertices /
  4,800 triangles. Muted actual source owner creates no mesh. A
  deliberately synthetic Boolean VISUAL active toggle, with all
  spectrum/energy/phase/accent inputs still zero, creates the exact
  original visual geometry, then hides it on mute. No sound synthesis
  or audio samples. 
- Original local visual city mesh binary and 6 decoded LOD geometry
  packs (3 districts × 2 tiers), 12 original source placement sites,
  actual original transform/nearest-period/LOD/visibility on six views.
  The source owner uses an explicit authorized local visual-file loader;
  no fetch, external asset or music provider is used.
- Exact original special Bassline sky sphere/visual shader, zero legacy
  ridges; exact body, halo, far, city, kinetic, atelier, meter and road
  shaders. Source original rolling 14-column road, 3,601 world rows,
  source physical rail boundaries +/-12.3999996, canonical normalized
  UV remains +/-6.3999996, paint 6. Six exact source ramp deck rows
  checked at both support endpoints and centers.
- 3,005 decoded source body interior rays clear; no actual native
  collision/GPU draw should be inferred.

BasslineFullScenery.bin has explicit schema 4 including the raw body
signal and normalized far fold. BasslineVisualLayers.json describes and
pins 12 independent visual-only typed packs, plus local original city
binary and original instance observations. Source Appearance records
exact shader files and hashes. All reactive values in source uniform
fixtures are zero, except the isolated Boolean visual visibility
toggle just described. No audio is present.

## Reproduce

Node 24.24.0 x86_64; Three r187, prior original qualified Canyon
manifest/binary, exact original Git object available. Use a fresh
isolated output folder containing these scripts; no existing source
checkout edits:

```bash
node "$out/generate.mjs" "$repo" "$out/geometry" 16
for c in clean tight-rail high-speed-grounded high-speed-ramp-air; do
  node --max-old-space-size=4096 "$out/drive-digital.mjs" "$out/geometry" "$out/$c.json" "$c"
done
node --max-old-space-size=4096 "$out/export-scene.mjs" "$repo" "$modules" "$canyonJSON" "$canyonBIN" "$out" "$out/scene-source"
python3 -B "$out/verify-source.py" "$out" > "$out/SOURCE-VERIFICATION.json"
(cd "$out" && sha256sum -c SOURCE-PINS.txt)
```

Generated Swift data leaf independently typechecks on Linux Swift
6.2.3, WITHOUT compiling a new admission or granting native physics.
TYPED-SPEC.json includes exact source pins and explicit sealed-admission
requirements. typed-spec.swift.inc is **inert** future handoff for the
existing corridor owner, not a second solver/runtime. Native forced
flight, native all-source gameplay, native Metal/Stage, timed
layout2 Trial/PB, actual audio playback, product activation and device
qualification remain separate.
