# Driving controls

Settings → Drive holds the driving style, city display and weather. Controls separates touch steering, keyboard and gamepad setup. Camera holds the driving view, cockpit, shake, right stick, drag and return settings. View holds graphics. Sound opens the effects mixer alongside the radio on desktop. It starts folded on narrow screens. Help shows the current mode's controls. New players use Sport. A driver choosing Classic keeps their latest Sport or Pro style on routes requiring free steering. The previous city-only Pro preference migrates to this fallback for Classic players.

Quick LAN Highway and city rides use personal handling. Custom rooms and official events may impose a shared setup. The pause menu displays who controls the choice and hides unsupported styles. Ghost sprints keep Classic. Ranked events lock the preset until the end of the run.

The HUD stores an independent layout for each input mode and orientation. Rotation uses the settled safe area. If one orientation has no saved layout, custom positions carry across wherever there is space. Rotating during editing retains drafts for both orientations until Save or Cancel. Radio defaults to an open side of the glass, with an optional shared position per orientation. Quick chat is available from the speech bubble during a shared city drive. Empty radar strips hide automatically.

## Restarting a mountain run

On a free downhill or uphill road, tap **Retry**, press **R** or press **D-pad Down** once. Time and drift reset together, in the same direction. This works from a city portal and from the Downhill menu. The city portal releases the car at 43.2 km/h with full nitro. A standalone restart begins at rest. A held key or controller button triggers just once. **X** or **Circle** recovers in place and preserves the clock and score.

Hold **V** or **L3** for rear view. Outside mountain runs the restart key still looks back and D-pad Down keeps its chat or catch-up action. **Y** and the on-screen chat control stay available on shared roads. Rebind the restart key under **Controls → Keyboard**. On a controller the chat assignment also controls retry on a pass. D-pad navigation still works inside menus.

## Split screen

On a desktop with a mouse or trackpad and a window at least 760 pixels wide, press **Split screen** beside Lobby. Edit the names, pick each car and choose **Choose map**. Select a usual Free Roam card. The first seat uses the main profile and selected vehicle. The second keeps its own name, vehicle and camera. Swatches in this screen override the visible finish without overwriting custom garage paint. The first swatch restores the garage finish.

| Action | P1 on the left | P2 on the right |
| --- | --- | --- |
| Throttle and brake | W and S | Up and Down |
| Steer | A and D | Left and Right |
| Handbrake | Space | M |
| Nitro | Left Shift | Right Shift |
| Camera and rear view (hold) | C and V | Period and Comma |
| Restart own pass | R | I |
| Gas lock and center view | F and B | J and P |
| Horn and recovery | H and X | Slash and L |
| Map and join partner in city | G and T | O and U |

A controller restarts its own car with D-pad Down. On a head-to-head run the shared race clock keeps going. Esc pauses both cars. Brackets change the shared station. **Controls → Split screen** remaps the two sets independently from normal driving. Assigning an occupied key swaps actions across both players. Some keyboards cannot report certain simultaneous keys. Remap the affected actions or use a gamepad.

Select **Two pads** and press a button on each controller. Auto assigns separate controllers in discovery order and keeps keyboard control available. Explicit pad numbers refer to browser slots. Choosing **Keyboard** or a numbered controller locks that driver to the selected device. Occupied assignments swap. Each player can remap their pad or use shared bindings. Shoulder buttons change cars, D-pad Up and Down change paint and Left and Right cycle input devices. Start or the bottom face button confirms. In **Local event**, Left and Right cycle races and Square or Triangle changes the mountain. Holding the rear camera key or its controller binding looks back until release.

## Wheel

In **Wheel**, Slide captures anywhere on the projected rim. A steady grip gives full gas. Lateral displacement turns the rack. Pulling down progressively releases the throttle, crosses a neutral band and then applies the brake. Moving up reverses that sequence. Separate pedals override the signed demand. Rotate retains direct angular steering with inward coasting and a linear hub. Both grips release on pointer loss, blur, camera changes and resizing.

In Driver and Cockpit, one pointer controls the visible column directly. Driver projects the hub and rim from the cabin camera into CSS pixels before accepting a new grip. A held grip keeps its starting position as the car loads up in a corner. The front tyres continue to obey the selected car, speed sensitivity and countersteer settings. On release the wheel blends back to the physical rack over 180 ms. The two sides and Center apply to both dashboards. Narrow screens put the rim below the instruments. The four small analog dials show throttle, brake, slip and nitro. The explicit Wheel setting restores Thumb in chase view. A separate Thumb selection retains the pad in cockpit view.

Start a drag anywhere clear of a button. In Sport and Pro, move sideways to steer, up to feed in throttle and down to brake. Diagonal movement controls both axes independently. The center stays fixed until release. Returning from full throttle to center coasts. Lift to coast. Gas lock keeps the throttle open until you brake or use the handbrake.

## Thumb and separate pedals

With optional Push for nitro enabled, at full throttle push another 22 CSS pixels upward to use nitro. Ease back or lift to stop. A single extreme position still gives ordinary full throttle. Disable the second push under Controls → Touch → Thumb & wheel options or start a steering drag from Nitro. A second finger can also hold the separate control. Hold E-brake to release rear grip. Slide upward while holding a pedal button to ease off. Full release takes 60 CSS pixels.

Classic retains lane targeting in Race, gas and optional push nitro thresholds in Free Roam and the optional downward handbrake gesture in Drift.

Swipe **up or down** at least 42 CSS pixels on the dedicated Gas lock or Auto switch to engage. Tap to disengage. The Gas pedal can never engage it. Releasing the last touch, losing capture or switching away clears momentary input. Driving controls suppress native selection and callouts. Text entry and photo sharing keep their system menus.

## Other controls in Sport and Pro

**Controls → Keyboard** binds physical keys independently of the current text language. Select an assignment and press a replacement key. Esc cancels an edit and values save immediately. Assigning a used key swaps both commands. Left and right Shift are independent. Reset keys leaves touch, gamepad and camera preferences intact. The garage and replay keep their own shortcuts.

Additional defaults include X for recovery, Q for rewind, Y for quick chat, H for horn, M for map or pass standings, T for the lobby or catch up, and the square brackets to tune stations.

| Action | Keyboard | Buttons or motion |
| --- | --- | --- |
| Steer | A / D or left / right | Arrows or tilt |
| Accelerate | W or up | Gas |
| Brake | S or down | Brake |
| Handbrake | Space | E-brake |
| Nitro | Shift or N | Nitro |
| Hold throttle | F | Swipe up or down on Gas lock |

Motion takes the first reading as neutral. Use Recenter after changing your grip. The projected gravity vector follows screen orientation. Filtering uses elapsed seconds and stops following stale sensor data after 800 ms.

## Fine tuning

**Steady touch** softens small changes and rapid steering input between 6 and 35 m/s. Releasing, reversing direction and recovering a slide stay responsive. It affects analog Thumb and Wheel only. Zero restores the raw response.

Thumb size runs from 90% to 400%. The ring fits inside the shorter screen dimension. Large sizes also expand the pinned touch target, subject to safe screen margins and space for the pedals. Sport and Pro cap the required finger travel at 104 CSS pixels horizontally and 92 vertically. Changing the ring size leaves Classic gesture thresholds intact.

Controller feedback uses the motors exposed by the browser. Road load and landing compression drive the heavy motor. Tyre scrub, braking and downshifts use the quicker motor. DualShock 4 and DualSense have distinct gains. Split screen samples each car independently. This uses standard dual rumble or single pulse, without requiring native trigger APIs. Set Vibration to zero to stop both motors.

Open **Settings → Drive → Steering & assists**. Picking **Pro** opens these sliders immediately. These settings are shared by the non-Classic profiles. Online and timed events can lock steering assists. Input response remains adjustable.

- Steering, throttle and braking sensitivity adjust partial inputs on the pad. Full travel always reaches full input.
- The steering curve shapes the pad and motion response. Values above 100% soften the center.
- The dead zone suppresses small unintentional movements. An active axis returns to neutral at 60% of the activation threshold.
- Speed assist limits steering angle at speed. Countersteer helps recover from a slide. Steering lock reduces maximum steering travel. Each slider scales its preset’s assistance from zero to the preset default.
- Left hand mirrors the controls. Pin pad places an adjustable starting area. A touch inside starts relative to its center. A touch outside starts at neutral under your finger.

Settings persist in the existing local profile. Reset response & assists leaves the thumb and wheel layout in place. Reset thumb & wheel in Controls → Touch leaves steering response alone. The shared thumb size and motion sensitivity have their own sliders.

## One-thumb drift

Sport and Pro Drift include extra downward travel. Steer at least 12% while moving past 104% of the normal brake range. The pad progressively transfers braking to the rear axle, reaching full handbrake at 126%. It remains active when steering passes through centre. A return below 94% brake travel releases it. Straight stops, Free Roam, Classic and touches that start on Nitro retain normal behaviour. Disable this in advanced driving settings.

In Academy, the first non-trivial input releases the rolling start. The eight lessons use real simulation ticks and write a separate completion mask. The cyan pace car replays scripted steering and pedal commands through a second Sport Kaido. It cannot award points to the player. Run `node --test tests/academy.test.js` and `node tests/academy.mjs` with a preview on port 5183. The last browser test accepts a URL and optional `webkit` argument.

## Integration and checks

`createInput(..., getHandling, saved)` reads the live run’s preset. `sample(dt, sensitivity)` returns a reused command object. Copy it before recording a sequence. Sport and Pro expose signed `steer` in [−1, 1], `throttle`, `brake` and `handbrake` in [0, 1], and boolean `nitro`. Classic exposes `steer` plus boolean `boost`, `brake` and `nitro`. Vehicle assistance and powertrain logic run after input sampling.

Run `node --test tests/analog.test.js tests/thumb.test.js tests/tilt.test.js` for normalization, pressure, cancellation, tilt, large targets and Classic regressions. Real-device validation still needs physical phone tilt, hand reach and simultaneous touches in both orientations.
