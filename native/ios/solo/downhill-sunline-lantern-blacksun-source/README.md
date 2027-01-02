# Sunline FM / Lantern Rest / Black Sun: independent original source lane

Original revision `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
source tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`,
original physics at 120 Hz, stock ZXC 31 / sport / clear / standalone Practice.
All source artifacts are generated from the original authorized local repo,
not from any future native output. No shared adapter, runtime, renderer,
Stage, product menu, repository or GitHub change.

Nine original source twin simulations consumed **fully digital** held-key
commands (steer −1/0/1, throttle/brake 0/1, handbrake 0, nitro Boolean).
Each command byte sequence uses the original five-byte encoding, with the
source controller's deterministic error diffusion of the steering/pedal
request. The calibrated exact command SHAs and terminal/contact counts were
frozen in DIGITAL-PLAN.json before full physical tape generation. The twin
original models were equal every tick; the verifier independently reconstructs
every packed command and checks tick/route/seam/rail counters.

| course | clean ticks / seam | rail ticks / seam / contacts / hit | highspeed ticks / seam / contacts / hits |
| --- | --- | --- | --- |
| 11 Sunline FM | 11025 / 10589 | 11062 / 10626 / 98 / 1 | 7923 / 7614 / 0 / 0 |
| 12 Lantern Rest | 11014 / 10579 | 11029 / 10594 / 36 / 1 | 7929 / 7620 / 57 / 2 |
| 13 Black Sun | 11740 / 11283 | 11752 / 11295 / 30 / 1 | 8109 / 7801 / 449 / 4 |

All **91,583** source ticks were grounded, and all nine physical tapes extend
the actual original Practice road beyond station 2500. This is not a timed
Trial/Attack/PB result or native gameplay claim. No source takeoff, tumble or
landing occurred: no fictitious flight witness is introduced. Rail contacts
for the three differently wide routes must be replayed through the one
existing native corridor rail handler rather than hardcoding 6.4 m.

The original 4,801 exact centerline rows and 1,201 render rows per route,
plus 10,405 / 10,450 / 10,435 geometry probes, produce three independently
typed Swift data leaves (typechecked on Linux Swift 6.2.3). Widths are
8.9 / 6.4 / 5.3 metres; drops 43.2 / 111 / 155 metres. The source Black Sun
lap height is -155.00000000000003 due to original evaluation ordering.
TYPED-SPECS.json specifies exact metadata and generated SHA pins.
typed-specs.swift.inc is **inert**, a handoff for later integration into the
existing Saltglass single-corridor adapter after the Kestrel/Vesper graph is
qualified. Do not compile it as a new independent owner. The existing
sealed metatype admission and common route selection must be explicitly
updated by the sole adapter owner; no new solver is created here.

## Scene source

The original Three r187 source exporter first proves the previously
qualified Canyon scenery binary is byte-identical. It exports real original
20-section body/halo/far payload, original sky sphere geometry and GLSL,
original rolling ribbon rows and canonical UV, original shader hashes and
landmarks. The independent verification checked **1,533,559 packed scene
words** and **9,015 decoded interior rays**, plus exact spans/hashes.

Source visibility is material: all three legacy skyline ridge meshes are
hidden for routes >=11; each new packed scene explicitly contains zero
legacy skyline vertices and triangles. Do not restore them in native just
to satisfy an old nonempty archive assertion. New routes use road passPaint
1 / 2 / 3, not the previous passPaint=0. Physical ribbon X changes with
halfWidth; original normalized texture UV remains canonical. There are 3601
world-row samples per route covering three laps and 14 columns each.
Sunline far tide is wet (168 vertices, 144 triangles, 12 wet anchors), while
Lantern/Black Sun far meshes are dry.

- Sunline FM: 65,553 body vertices, 76,645 body triangles, 248 halo points,
  794 far vertices and 994 far triangles. Independent exact world Y=-49
  coastal-sea triangles, wet far tide at -49.14.
- Lantern Rest: 58,738 body vertices, 67,351 body triangles, 79 halo points
  (11 empty halo sections), 351 far triangles. Independent exact Y=-87
  Mirror Tarn triangles; tunnel source roof clearance about 5.81 m.
- Black Sun: 33,881 body vertices, 37,786 body triangles, 8 halo points
  (17 empty halo sections), 387 far triangles. Independent exact 140
  survey-observatory reflector triangles at station 2120, tunnel clearance
  about 5.38 m. The source eclipse sky has a distinct fragment shader
  (SHA 2cff5eda…); no generic legacy skyline substitution.

No audio was fetched, generated, extracted or qualified. The scene
exports are visual-only and no Metal GPU draw, iPhoneOS application,
product activation, or device observation is claimed.

## Reproduce in a new cloud folder

Use Node 24.24.0 on x86_64. The exact previously verified Three r187 modules
and Canyon source artifacts are required; the exporter checks their bytes.
The new directory must contain these scripts, and source outputs must not
already exist. The original source itself is extracted using git archive
at the pinned revision; no working-tree code is edited.

```bash
for row in "11 sunline" "12 lantern-rest" "13 black-sun"; do
  read -r i name <<< "$row"
  mkdir "$out/$name"
  node "$out/generate.mjs" "$repo" "$out/$name/geometry" "$i"
  for c in clean tight-rail high-speed; do
    node --max-old-space-size=4096 "$out/drive-digital.mjs" "$out/$name/geometry" "$out/$name/$c.json" "$c" "$i"
  done
done
node --max-old-space-size=4096 "$out/export-scenes.mjs" "$repo" "$modules" "$canyonJSON" "$canyonBIN" "$out" "$out/scene-source"
python3 -B "$out/verify-source.py" "$out"
(cd "$out" && sha256sum -c SOURCE-PINS.txt)
```

SOURCE-MANIFEST.json and SOURCE-PINS.txt cover the output artifacts,
generators, typed handoff, and verified evidence only. They deliberately
omit archived source copies, intermediate logs, dependency caches and all
unrelated user files.
