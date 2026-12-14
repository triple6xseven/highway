# Driving controls

Settings → Drive holds the local driving style, steering input and advanced controls. View holds camera, cockpit and graphics. Sound holds the mixer. Help shows the current mode's controls. New players use Sport. A driver choosing Classic keeps their latest Sport or Pro style on routes requiring free steering. The previous city-only Pro preference migrates to this fallback for Classic players.

Quick LAN Highway and city rides use personal handling. Custom rooms and official events may impose a shared setup. The pause menu displays who controls the choice and hides unsupported styles. Ghost sprints keep Classic. Ranked events lock the preset until the end of the run.

## Wheel

In **Wheel** the cockpit reports the projected rim in CSS pixels. A pointer captures that ellipse at first contact. The input adapter unwraps successive polar angles, ignores rotation inside the hub and rebases immediately at either lock. A 68° arc gives full steering. Walking the finger inward changes throttle to coast and then braking. Push 14–24 CSS pixels beyond the rim to activate nitro, depending on screen size. The arc above the wheel shows pedal input, nitro travel and remaining charge. Bring the finger back to the rim to release boost. The first touch can never activate it. A deep inward pull with steering uses the existing drift handbrake option. Pointer loss, blur, camera changes and resizing clear the gesture.

One pointer controls the visible column directly. The front tyres continue to obey the selected car, speed sensitivity and countersteer settings. On release the wheel blends back to the physical rack over 180 ms. The two sides and Center apply to both dashboards. Narrow screens put the rim below the instruments. The four small analog dials show throttle, brake, slip and nitro. The explicit Wheel setting restores Thumb in chase view. A separate Thumb selection retains the pad in cockpit view.

Start a drag anywhere clear of a button. In Sport and Pro, move sideways to steer, up to feed in throttle and down to brake. Diagonal movement controls both axes independently. At the end of travel the neutral point follows your finger, so moving back immediately starts to unwind the steering. Lift to coast. Gas lock keeps the throttle open until you brake or use the handbrake.

## Thumb and separate pedals

At full throttle, push another 22 CSS pixels upward to use nitro. Ease back or lift to stop. A single extreme position still gives ordinary full throttle. Disable the second push under Advanced driving or start a steering drag from Nitro. A second finger can also hold the separate control. Hold E-brake to release rear grip. Slide upward while holding a pedal button to ease off. Full release takes 60 CSS pixels.

Classic retains lane targeting in Race, the original gas and nitro thresholds in Free Roam and the downward handbrake gesture in Drift.

Swipe **up** at least 42 CSS pixels on the dedicated Gas lock or Auto switch to engage. Tap to disengage. The Gas pedal can never engage it. Releasing the last touch, losing capture or switching away clears momentary input. Driving controls suppress native selection and callouts. Text entry and photo sharing keep their system menus.

## Other controls in Sport and Pro

| Action | Keyboard | Buttons or motion |
| --- | --- | --- |
| Steer | A / D or left / right | Arrows or tilt |
| Accelerate | W or up | Gas |
| Brake | S or down | Brake |
| Handbrake | Space | E-brake |
| Nitro | Shift or N | Nitro |
| Hold throttle | F | Swipe up on Gas lock |

Motion takes the first reading as neutral. Use Recenter after changing your grip. The projected gravity vector follows screen orientation. Filtering uses elapsed seconds and stops following stale sensor data after 800 ms.

## Fine tuning

**Steady touch** softens small changes and rapid steering input between 6 and 35 m/s. Releasing, reversing direction and recovering a slide stay responsive. It affects analog Thumb and Wheel only. Zero restores the raw response.

Thumb size runs from 90% to 400%. The ring fits inside the shorter screen dimension. Large sizes also expand the pinned touch target, subject to safe screen margins and space for the pedals. Sport and Pro cap the required finger travel at 104 CSS pixels horizontally and 92 vertically. Changing the ring size leaves Classic gesture thresholds intact.

Open **Advanced driving** with Sport or Pro selected.

- Steering, throttle and braking sensitivity adjust partial inputs on the pad. Full travel always reaches full input.
- The steering curve shapes the pad and motion response. Values above 100% soften the center.
- The dead zone suppresses small unintentional movements. An active axis returns to neutral at 60% of the activation threshold.
- Speed assist limits steering angle at speed. Countersteer helps recover from a slide. Steering lock reduces maximum steering travel. Each slider scales its preset’s assistance from zero to the preset default.
- Left hand mirrors the controls. Pin pad places an adjustable starting area. A touch inside starts relative to its center. A touch outside starts at neutral under your finger.

Settings persist in the existing local profile. Reset advanced controls restores the response, assists and layout. The shared thumb size and motion sensitivity have their own sliders.

## One-thumb drift

Sport and Pro Drift include extra downward travel. Steer at least 12% while moving past 104% of the normal brake range. The pad progressively transfers braking to the rear axle, reaching full handbrake at 126%. It remains active when steering passes through centre. A return below 94% brake travel releases it. Straight stops, Free Roam, Classic and touches that start on Nitro retain normal behaviour. Disable this in advanced driving settings.

In Academy, the first non-trivial input releases the rolling start. The eight lessons use real simulation ticks and write a separate completion mask. The cyan pace car replays scripted steering and pedal commands through a second Sport Kaido. It cannot award points to the player. Run `node --test tests/academy.test.js` and `node tests/academy.mjs` with a preview on port 5183. The last browser test accepts a URL and optional `webkit` argument.

## Integration and checks

`createInput(..., getHandling, saved)` reads the live run’s preset. `sample(dt, sensitivity)` returns a reused command object. Copy it before recording a sequence. Sport and Pro expose signed `steer` in [−1, 1], `throttle`, `brake` and `handbrake` in [0, 1], and boolean `nitro`. Classic exposes `steer` plus boolean `boost`, `brake` and `nitro`. Vehicle assistance and powertrain logic run after input sampling.

Run `node --test tests/analog.test.js tests/thumb.test.js tests/tilt.test.js` for normalization, pressure, cancellation, tilt, large targets and Classic regressions. Real-device validation still needs physical phone tilt, hand reach and simultaneous touches in both orientations.
