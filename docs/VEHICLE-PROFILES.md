# Vehicle profiles

[profiles.js](../src/physics/profiles.js) contains the immutable Physics 2.0 registry. The original five configurations and four most recent additions are shown here. [collection.js](../src/collection.js) supplies the remaining dimensions and engine families. Vehicle IDs follow the existing garage order. Sport and Pro use this registry for solo Free Roam and Drift. Classic keeps the original Free Roam builds. Race, multiplayer and ghost challenges keep their original handling rules.

## Street configuration

These figures describe the fictional cars configured in the simulation. Peak mechanical horsepower comes from the maximum of torque × angular velocity across each piecewise linear engine curve, before drivetrain losses. The test suite checks it independently at one-RPM intervals.

| ID | Model | Layout | Mass (kg) | Static front load | Wheelbase (m) | Peak (N·m) | Peak (hp) | Dry grip μ | Lock |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| 0 | Veloce | RWD V12 | 1460 | 43% | 2.64 | 680 | 689 | 1.22 | 34° |
| 1 | Kaido | RWD turbo six | 1210 | 51% | 2.52 | 505 | 424 | 1.14 | 39° |
| 2 | Riot | RWD supercharged V8 | 1790 | 55% | 2.83 | 810 | 583 | 1.10 | 36° |
| 3 | Orbit | AWD turbo wagon | 1835 | 56% | 2.88 | 675 | 522 | 1.17 | 33° |
| 4 | Vesper | RWD V10 | 1265 | 46% | 2.57 | 555 | 641 | 1.33 | 31° |

Among the original five, Veloce carries more weight over its driven rear wheels. Kaido combines the lowest yaw inertia with the most steering travel. Riot delivers strong torque from low RPM and needs space to change direction. Orbit sends 42% of drive torque forward. Vesper combines the highest dry grip with the shortest steering travel and fastest rack.

Each profile supplies engine torque fractions by RPM, six forward gear ratios, final drive, wheel radius, efficiency, engine braking, turbo response time and shift duration. Geometry uses metres, yaw inertia uses kg·m², drag uses CdA in m², steering uses radians and radians per second, and suspension uses natural angular frequency in rad/s and a dimensionless damping ratio.

## Garage measurements

The Specs page shows Street reference runs, even with a custom tune selected. The test drives Sport at full throttle for two minutes on a flat, dry road without nitro. At the first simulation tick at or above 100 km/h, the benchmark copies the complete car and applies full braking until the copy stops. The distance includes brake actuation and residual throttle from the launch. The original continues to measure peak speed over the full run.

Compared with main at `72fc616`, the 32 non-ZXC cars reach 100 km/h 4.1–8.8% sooner on this bench (median 7.2%). Each keeps its own peak engine torque and horsepower, gearing, layout, mass, cornering grip and brakes. The change fills in low/mid-range torque, shortens interrupted shifts, and modestly improves the driven straight-line footprint under power; Pro still permits manual wheelspin. ZXC is the unchanged reference, not a target time for the rest of the garage. Classic and archived input tapes keep their period physics.

| Model | Previous 0–100 (s) | Current 0–100 (s) | Peak (km/h) | 100–0 (m) |
|---|---:|---:|---:|---:|
| Veloce | 3.93 | 3.59 | 320 | 36.6 |
| Kaido | 4.86 | 4.49 | 268 | 38.6 |
| Riot | 5.53 | 5.11 | 269 | 40.2 |
| Orbit | 3.69 | 3.53 | 301 | 37.8 |
| Vesper | 3.74 | 3.49 | 284 | 33.8 |
| Aurelia | 4.75 | 4.37 | 296 | 36.6 |
| Ione | 3.46 | 3.22 | 322 | 34.8 |
| Solstice | 4.03 | 3.76 | 277 | 35.4 |
| Mistral | 3.92 | 3.72 | 268 | 37.0 |
| Nocturne | 5.23 | 4.84 | 308 | 37.5 |
| Xiphos | 3.73 | 3.41 | 306 | 34.1 |
| Sable | 3.73 | 3.57 | 293 | 36.7 |
| Koi | 5.18 | 4.80 | 246 | 38.3 |
| Caldera | 5.22 | 4.83 | 288 | 38.9 |
| Alcyon | 3.59 | 3.43 | 280 | 35.9 |
| Cassette | 4.81 | 4.45 | 271 | 37.6 |
| Seraph | 3.76 | 3.50 | 291 | 34.1 |
| Vela | 4.15 | 3.87 | 271 | 36.5 |
| Kestrel | 3.83 | 3.62 | 265 | 36.3 |
| Carmine | 5.43 | 5.03 | 289 | 38.2 |
| Parallax | 3.75 | 3.45 | 291 | 34.7 |
| Mist | 3.80 | 3.63 | 301 | 36.3 |
| Tsubaki | 5.41 | 5.01 | 255 | 39.2 |
| Dune | 5.25 | 4.88 | 270 | 39.0 |
| Nacre | 3.63 | 3.48 | 276 | 36.9 |
| Prism | 5.28 | 4.89 | 250 | 37.8 |
| Requiem | 3.93 | 3.66 | 279 | 35.0 |
| Sundial | 4.53 | 4.20 | 275 | 36.5 |
| Bingo | 4.12 | 3.83 | 298 | 36.3 |
| Nightclaw | 5.14 | 4.74 | 310 | 37.4 |
| Emberjack | 4.56 | 4.16 | 228 | 39.0 |
| ZXC mobile | 1.99 | 1.99 | 318 | 36.8 |
| RAMANCHIK | 7.37 | 6.91 | 239 | 40.5 |

IDs 27–30 retain earlier save indices. Sundial uses a stable oval chassis. Bingo pairs its ladder wing with a 635 N·m turbo six (579 hp), 47° of steering lock, a 3.72 final drive and a wider useful rev range. The limited-slip clutch and self-aligning front rack make it easier to catch a slide without changing the car’s direction for the driver. Garage finishes and custom tunes remain in slot 28; the wire key for historic board entries remains `Skyfin`. Bingo uses the same title and garage presentation as the other cars, with common headroom for tall silhouettes in wide views. Its stock wing still gets extra road clearance in the driving chase camera. Nightclaw trades rear traction on launch for a strong top end. Emberjack puts more weight on the driven axle and loses speed to its exposed tyres and motor. The new bodies use a single indexed body draw per hero, including the louvers, chrome headers, truss wings and lamp housings.

Run `node --test tests/garage-bench.test.js` to check the numbers shown in the garage. [bench.js](../src/physics/bench.js) includes the command to print the full fleet. The phone reads the stored measurements without running the benchmark in the game. To compare actual driving modes, run `node tests/bench-fleet-launch.mjs /path/to/previous-main` for all 33 cars in Highway, City and mountain practice, each in Sport and Pro.

### Contact solver verification

With an archived checkout, run `node tests/bench-fleet-contact.mjs /path/to/previous-main` to compare 33 chassis with identical installed hardware and three tyre compounds, in Sport/Pro and on the game's clear/rain surfaces. Each car launches from rest to 135 km/h, changes direction, and brakes. The same script checks three representative cars through the actual City entry and weather system. It compares full player states as well as acceleration, sideslip and axle load transfer.

The 120 Hz tyre solver avoids evaluating zero slip through trigonometry and tread relaxation. It also skips an empty scrub filter only when its existing target is mathematically zero. No approximate slip threshold was added. `node tests/bench-neutral-contact-cpu.mjs /path/to/previous-main` reports solver-only CPU measurements and separate math-call counts; it does not measure phone FPS.

## Tuning

Choose a car and open **Tuning**. The header shows the active preset and how many non-stock parts are in use. **Presets** changes the handling setup; **Parts** fits hardware and **Adjustments** opens the dials for the selected system. Each dial explains what increasing or decreasing it does. Expand **Compare with stock** for power, weight and grip figures. **My setups** saves up to eight named snapshots per model (up to 24 Unicode characters); load, replace, rename or delete a snapshot without changing another car. Reset tune returns the active build to factory parts and offsets without deleting saved snapshots. Reset paint remains independent.

Street uses the stock configuration. Drift moves grip forward, locks the differential more and increases steering travel. Grip stiffens the suspension and opens the differential for cornering. Highway reduces steering travel and lengthens the gearing. Custom keeps its own values when switching between presets. Quick presets leave installed parts and advanced calibration in place; only the engine hardware changes peak engine output.

| Offset | Range | Raising the value |
|---|---:|---|
| Grip balance | ±8 percentage points | More front grip, less rear grip |
| Brake bias | ±8 percentage points | More braking on the front tires, less front grip available for turning |
| Differential lock | ±25 percentage points | Stronger coupling under power, less freedom for the wheels to turn at different rates |
| Steering lock | ±8° | More travel for catching slides, more sensitivity at large inputs |
| Final drive | ±12% | More torque at the wheels, lower speed at the same RPM |
| Spring frequency | ±18% | Faster body response, less compliance over bumps |
| Damping ratio | ±14 percentage points | Less oscillation, slower recovery at high damping |

### Installed hardware and advanced dials

Hardware is applied at setup construction, never as an independent pose correction or per-frame allocation. All five mechanical slots have a factory setting and three upgrade levels. Engine increases torque and computed horsepower; transmission shortens the shift interruption and lowers driveline losses; brake parts increase service-brake effort, not handbrake torque; suspension changes natural frequency, damping and centre of gravity; weight reduction decreases mass and inertia. Tyre compound is separate:

| Compound | Longitudinal ceiling | Front lateral ceiling | Rear lateral ceiling |
|---|---:|---:|---:|
| Street / factory | 1.00 | 1.00 | 1.00 |
| Sport | 1.055 | 1.055 | 1.055 |
| Grip | 1.07 | 1.17 | 1.17 |
| Drift | 0.98 | 1.04 | 0.83 |
| Drag | 1.26 | 0.78 | 0.80 |

These are multipliers on the dry base contact model, not measured lap times or forces at every load. Drag trades lateral authority for a higher straight-line ceiling; Drift reduces rear lateral authority to permit earlier breakaway. Actual acceleration and cornering still depend on power, tyre slip, combined load, gearing and driving inputs.

Ten additional calibration dials affect front and rear lateral tyre response (±15% independently), steering rack rate and service-brake pressure (±20%), plus ratios of gears 1–6 (±5% each). Every ratio remains ordered across its complete envelope. The existing factory bench remains explicitly a Sport/Street reference; the garage shows the actual effective setup figures without simulating a fleet on the player's device.

Personal builds are available in eligible solo/free drive and pass practice. Ranked Attack, Drift Challenge and fixed competitive peer events retain stock mechanics; the personal body and paint selections remain independent. Existing social and positional-record keys are unchanged.

## Glazing

The broad panes on the road cars follow curved rails with a shared tangent at the windscreen centre. Most glass reuses the body shader with its own finish tag; view-dependent cabin silhouettes, tint and highlights simulate depth without alpha sorting, extra draws, a cube map or an interior scene. The stock models add 28–96 triangles each and remain below 13,000 including the four wheels. The smaller traffic models use a separate raked cabin with a simpler reflection. The flight canopy keeps its radial cross sections.

ZXC mobile is the exception: the windscreen, rear screen, two door windows and two hooked quarter windows close the actual cabin, and the real seats and cage remain visible behind the tinted panes. The six panes share the existing transparent optical submission with the tail halos. Premultiplied glass and additive halo output coexist in one material; simplified analytic halo geometry offsets the extra panes (11,958 → 11,910 triangles stock, 12,990 → 12,942 maximum kit, four draws unchanged). The shared pane geometry lives as long as any ZXC instance uses it; ghost fade and halo suppression are per car. No new screen-copy/refraction pass or transparency sort per pane.

## Body kit assembly

The stock, Street, Touring and Rush parts keep their original four 2-bit slots (front, skirts, arches and rear). The older wing extension keeps its existing values too. The Signature series adds one independent high bit for each of the five slots; a selected Signature part has no value in its corresponding old field. Non-canonical integers fall back to stock. The packed integer travels with appearance, not movement or performance tuning. An older client can display stock for a Signature code it does not recognize.

**Garage → Body → Fit all 5** fits all five model-specific parts. The part picker can mix individual Signature, legacy and stock parts. Choosing Street, Touring or Rush replaces the four body panels and leaves the wing alone. **Stock** can set the current kit aside and restore it for that car later; it does not reset paint, nitro, driving settings or another car.

**Saved looks** in the Body screen stores up to six named body kits per car. Save equipped copies only the five fitted body options. Choosing a saved look previews it until **Apply look**. Closing the shelf, switching cars or leaving Body restores the fitted kit without saving the trial. Delete removes the named entry, not the parts on the car. Named performance setups and the existing Stock shortcut are separate.

The first fitting measures bumper reach, arch widths and rocker clearance from the silhouette. Added panels use the existing paint, metal and carbon finishes and are packed into the existing opaque body draw. Only the fitted instance owns a private combined buffer. Changing kit, returning to stock or releasing the car disposes that buffer. Paint and plate edits keep it intact. Body kits do not alter collision, grip or drivetrain.

## Body graphics

A 512 × 512 sheet maps to both sides, the top, nose and tail in the existing paint shader. A sticker uses a local motif number, a face, coordinates in thousandths, width, angle and RGB. A text layer adds up to 20 Unicode code points. Glyph shape can vary with platform fonts. The material owner releases the previous texture on revision changes and model eviction. Undecorated vehicles have no sheet. Above 32 layers the editor caches the layers below and above the selection during dragging.

Editable stacks live in separate per-model storage entries. The validated profile carries a 16-character revision. Each receiver pulls 2,304 characters at a time from the owning seat or host, with a retry timer and queue limits. The stream of driving updates carries no layer data. Up to 96 layers use vector parameters. Larger designs use run-length encoded RGBA4, falling back from 512 to 256 or 128 pixels to fit in 65,537 ASCII characters including the size tag. Reject data with inconsistent offsets, dimensions or lengths. A client retains up to eight transfer strings. The owner of a custom design keeps the full local sheet.

## Persistence and validation

The garage stores cosmetics in `saved.tunes` and performance settings in `saved.tuning[vehicleId]`. The latter contains a version, a lowercase preset name and optionally a complete custom offset map. V2 additionally accepts sparse, strictly validated `parts` and `advanced` maps; omitted values are factory defaults. V1 retains its original wire structure and physics for historic sessions. Named local snapshots live in `saved.garageSetups[vehicleId]` and never enter an online packet or a record format. Preset names are `street`, `drift`, `grip`, `highway` and `custom`. ZXC alone additionally accepts the V2 `zxc-raw` stock-build preset. Only integer offsets within the table bounds are accepted. The custom preset requires a complete map.

`validateTuning(value)` returns a frozen defensive copy or null. Unknown keys, versions, incomplete maps, non-numeric entries and out-of-range values fail validation. `getSetup(id, tuning)` reconstructs the setup from the registry, falling back to Street on malformed local data. Callers handling incoming or replay data should reject invalid tuning before requesting a setup. LAN currently carries cosmetics only.

Treat registry IDs and the positional ghost wire format as a compatibility contract. A change to a car’s stock mechanics versions the input ruleset and retains the old setup for historical input tapes; it does not by itself require a new positional format. Version tuning data when its offset units, ranges, presets or saved schema change. Keep IDs stable across save versions.

Run `node --test tests/profiles.test.js` to check profile invariants, horsepower, preset changes, serialization, validation and the boundaries of every control.

### ZXC mobile

Choose **Garage → ZXC mobile → Tuning → Presets → ZXC Raw** to drive the 900 N·m ZXC as it handled before the Sport/Pro stabilization. Its original caster and power delivery are restored, including its tendency to spin under a sustained throttle kick. The garage keeps your installed parts, dials and custom offsets but does not apply them in Raw; pick another quick setup to use them again. Raw is available in drives that accept personal setups (including mountain practice), not verified mountain events. Sport and Pro remain unchanged unless you select Raw. This restores the original ordinary driving response; intentional two-pedal burnouts and rollovers still use the current game mechanics.

ID 31 is the 1,345 kg silver and cobalt touring coupé. Its 900 Nm V8 drives the rear axle. On throttle the rear slicks provide stronger longitudinal bite when pointed straight; steering into a slide progressively trades that bite for wheelspin. Lateral forces still come from the normal combined-slip tyre model. Sport restores the earlier front-flow caster and progressive differential assistance so sustained steering and a handbrake flick do not freely spin the car. Pro uses a separate, more stable combined-slip and torque balance; opposite lock and throttle lift are still the driver’s choices. Neither the clutch nor the rack writes pose, yaw rate or speed.

On level, dry Sport / Street asphalt the bench measures **1.99 s to 100 km/h**, 318 km/h peak, and 36.8 m to stop from 100 km/h. This is measured under throttle without nitro; grades and surface grip change the result. Classic keeps its arcade donor rules and Adrenaline keeps the universal assisted launch. Earlier input tapes and suspended drives retain their exact generation: Air2 uses the former 743 Nm setup, ZXC2 uses the original 900 Nm setup and rack behavior. Fresh input sessions carry the new tuning ruleset.

### Workshop readouts and saved builds

Dry nominal tyre figures now show four separate values: front/rear traction and braking, and front/rear lateral grip. Each uses the fitted compound and the actual axle balance of both the selected and stock car; the numbers are not a prediction of instantaneous road force under weather or dynamic load. A pending Replace/Delete confirmation is bound to the active build. Changing the tune (including Reset tune) invalidates the question instead of overwriting a named build with a different configuration.
