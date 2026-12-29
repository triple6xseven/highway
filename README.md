# Highway · Afterglow

[**Play in your browser**](https://triple6xseven.github.io/highway/) · [Open the iPhone QR code](docs/iphone.png) · [Multiplayer guide](docs/MULTIPLAYER.md) · [Roadmap](docs/ROADMAP.md) · [iOS engineering](docs/ios/README.md)

Cruise an eight-lane highway with up to three friends, chase their ghosts when they’re away, race three bots or learn to drift on Switchback.

[Release verification](https://github.com/triple6xseven/highway/actions/runs/52465673696) · [Reproduce the checks](docs/TESTING.md). The published browser release passed the multiplayer rejoin, touch input and landscape mountain-route checks. I play the browser version on my iPhone, usually in landscape. The linked checks do not measure frame rate on my phone.

## iOS IPA downloads · unsigned device builds

- [**Highway Afterglow — latest bundled iOS app (.ipa)**](https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/Highway-Afterglow-WKWebView-latest-unsigned.ipa) — complete game wrapped in Capacitor/WKWebView, version 1.0 (8), web source `15de3f1`, wrapper `07bbc24`, 7.34 MB. Same bundle ID and local save origin; actual landscape Simulator and unsigned arm64 build qualified. [Verified publication](https://github.com/triple6xseven/highway/actions/runs/52465296354) · [SHA-256 and manifest](https://github.com/triple6xseven/highway/blob/ios-downloads/downloads/ios/bundled-latest.json). Physical iPhone launch and sustained performance remain unverified. If Chrome or Windows reports malware, do not bypass the warning.
- [**Highway Native Lab — current City first-frame fix (.ipa)**](https://raw.githubusercontent.com/triple6xseven/highway/00ae8a3b36f88ec894fcc1c300bcfc99f214844b/downloads/ios/native-x35-city-start-39d4f6e/Highway-Native-Lab-X35-City-Start-Fix-unsigned.ipa) — Swift/Metal iPhone hardware preview 0.1.7 (38), source `39d4f6e`, 14.96 MB, optimized arm64 (`-O`). Opens City only after its first matching rendered frame; restores live solver-driven vehicle audio. Actual Apple GPU rendered two nonblack complete offscreen frames at ticks 0 and 2, using original world resources. Same native bundle ID; updates in place with the same signing account. One app with Downhill and bounded City, original detailed buildings and skyline, palms, parked traffic and native Eco drawable scale. Visible FPS, CPU/GPU timings when available, frame pacing and stalls, source revision and City Copy log. [Apple build, GPU checks and verified publication](https://github.com/triple6xseven/highway/actions/runs/52530010056) · [SHA-256 and manifest](https://github.com/triple6xseven/highway/tree/00ae8a3b36f88ec894fcc1c300bcfc99f214844b/downloads/ios/native-x35-city-start-39d4f6e). Physical iPhone display, gameplay/performance and full City remain unqualified. [Archived X35 build 36](https://raw.githubusercontent.com/triple6xseven/highway/6d1e810e5c7aca17de1dc23cacfb04aa0b68e6aa/downloads/ios/native-city-x35-startup-0a7d0cb/Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa) (reported black City), [archived X35 build 35](https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/native-city-x35-eb200f1/Highway-Native-Lab-X35-Preview-unsigned.ipa) (reported inactive startup buttons), [X34 preview](https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/native-city-x34-cd21982/Highway-Native-Lab-X34-Preview-unsigned.ipa), [X33 preview](https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/native-city-x33-6fd0412/Highway-Native-Lab-X33-Preview-unsigned.ipa) and earlier Canyon Practice-only packages remain in the [native download archive](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios).

[Download index and SHA-256 checksums](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios) · [iOS engineering plan](docs/ios/README.md). Sign the unsigned IPAs with your own authorized setup (e.g. Sideloadly). Both target iOS 16+ and have different bundle IDs; the native lab does not replace the bundled game.

![Emerald instruments in the sunset cockpit](docs/emerald.webp)

![Highway at sunset](docs/highway.webp)

## Start driving

Tap a picture to leave immediately. **Highway** opens the eight-lane road, **Chertogi Goroda** opens the 3D city and **Downhill** starts mountain practice. **Events** contains Race, Last Light, Free Drift, Mountain trials and Drift Academy. **Garage** opens the car collection. The settings gear opens Drive, Controls, Camera, View, Sound and Help.

![Title screen, driving profile and nearby room discovery](docs/drive-menu.webp)

## Play together

**Settings → Help → Ride telemetry** records a temporary performance log. Start recording, drive, then tap **Copy ride log**. It stays off on the next launch. Copying stops it. The summary includes the whole drive, with separate figures for nearby and distant players. In the city it also reports [street geometry memory and uploads](docs/PERFORMANCE.md#street-geometry-storage).

### Split screen on one PC

Select **Split screen** beside Lobby, choose both cars and press **Choose map**. Pick the usual **Highway**, **Chertogi Goroda**, **Downhill** or **Free Drift** ride. **Solo** works offline. In a **LAN** or **Global** quick ride two computers can each bring two local drivers. One radio, weather and traffic clock serve both views. **Local event** still offers a 1,600 m sprint and a 90-second drift competition.

**P1** drives with WASD, **P2** with the arrow keys. Use **Two pads** to connect two controllers or assign a keyboard and a specific controller to either player. Open **Settings → Controls → Split screen** for individual bindings. Click **×** beside **2 drivers** to return to a single car.

[Local controls and controller assignments](docs/INPUT-SYSTEM.md#split-screen)

![Two independent cameras in a local race on Saffron Ridge](docs/split-screen.webp)

### Mountain records

Open **Downhill**, pick **↓ Downhill** or **↑ Uphill**, then choose a route. Fourteen of the seventeen routes have native City pass entrances, including **Sunline FM**, **Lantern Rest** and **Black Sun**. **Orbital Descent**, **Eclipse Cathedral** and **Bassline Highway** remain standalone rides available from the City map. **Pause → Return to City** restores your parking spot. **Global standings cover every available start:** all seventeen standalone roads and fourteen City passes, uphill and downhill. Standalone and City finishes belong to separate boards, even on the same road. Their boardwalks and overlooks sit behind barriers, outside the 12.8 m driving ribbon. In the city, drive straight up a pass or take its hidden arch to start from the summit. The same two checkered lines mark both ends of a 2.4 km run. Cross one to start the clock and drift score. Turn around beyond the other line to start a fresh run in the opposite direction.

**Orbital Descent** is the fifteenth ordinary Downhill road. Pick it in **Downhill**, or choose **City Map → Passes → 12 · Orbital Descent → Start descent**. The City shortcut opens the same standalone drive; **Teleport** only takes you to the blue ring’s approach road. You drive the Helios service viaduct: the deck leans into the curves and magnetic wheel clamps add grip without steering for you. The usual controls, timer and retry still apply. You drive this route without an online room. Choose Global before driving to submit a valid finish, or Solo or LAN to keep it on this device. The previous layout remains read-only. Choose **Menu**, then **City**, to resume your parked City ride.

A city portal, a summit jump from the map and **Retry** on a city descent all release the car at 43.2 km/h with full nitro, nine metres before the clock starts. Standalone Downhill keeps its standing start. The **Clean** readout above the slip bar tracks linked drifts and each 50 m of uninterrupted sliding. Drift within 83 cm of a rail for **Wall +20%**. Touching it breaks the chain.

Tap the time or score to collapse the card without stopping the challenge. Tap the stopwatch to bring it back. The flag opens **Fastest** and **Drift** with independent records for each road, direction and start mode. City passes and standalone Downhill use separate records and ghost cars. **Legacy** and **Old local** show the original combined tables. The HUD compares your nickname’s best on this device with the world best. In standalone practice press **M** or **R1** for standings. In the city use **Map → Passes → Records** after discovering the pass.

**Global** ranks the best result per nickname across all handling classes. Each result shows the car and driving mode. **My class** filters to the current division (Sport and Pro together, Adrenaline separately). Changing the weather keeps your rankings. **Local** shows records on the device. These filters also appear under **City map → Records**. Select a challenge pin to compare just that spot. Daily sprints change at midnight UTC.

Both goals run together on each pass. **Time** follows the fastest time in sunset gold. **Drift** follows the drift record in violet and cyan. **Time + Drift** marks one drive holding both titles. Your new local personal best saves its own recording. On the Local board, choose **Watch my ghost** for the selected metric. A recorded ReflexCore drive can fill an empty ghost slot. In Global standings, the recorded finish competes on the same road, direction and metric. **Watch #1** follows whoever leads. These cars remain visible when looking back. The pass HUD’s ghost button cycles through cars with names, cars only, and hidden. It remembers your choice. **Settings → Drive → World record ghosts** cycles the same switch and lets you choose Time and Drift separately. Neither changes live multiplayer cars. Global automatically submits valid scores and the route of a new world record. Select **Fastest** or **Drift** on the Global board, then **Watch #1** to scrub through that drive. **City map → Records → Global** also offers **Watch #1** on recorded city challenges.

Eligible Global finishes submit public scores even in named rooms. A leading run can share a compact car trace with its public result. Show ghosts only changes what you see; choose Solo or LAN to avoid publishing to Global. A new leader replaces that recording. An older score without a trace keeps its place. The viewer recreates the road and car model, not the driver's exact paint, weather history, engine telemetry or surrounding traffic.

**ReflexCore** is a named recording of a computer-driven run. Its ghost uses the same appearance, replay controls and timing as the others. The standing belongs to the actual recorded finish, and playback never joins the online room as a player.

Repeating a corner cannot award distance twice. Use the reset button or Circle to get back into a lane at the same distance. The timer and banked points continue. The current slide ends. Joining mid-course, rewinding or changing setups mid-run makes that attempt practice only. Solo and LAN keep results on this device. Global online also submits completed runs under the in-game nickname, car and handling, then refreshes the board for drivers in the same room. These are unverified community results. Timed duels and Mountain trials keep their own rules.

### Personal plates and finishes

In **Garage → Finish** press the multicolor **+** and mix RGB channels or enter a six-digit hex color. Apply saves it on this model. A factory swatch replaces the mix. **Plate** saves up to eight letters, digits and symbols immediately across the entire garage. The crew sees the finish and plate in the lobby and on the car. A nearby tag repeats custom lettering for small screens. In an online lobby, open your car, edit the finish and press **Select car** before starting.

### City signals

Follow the four traffic avenues or try **Rush Hour**. Cars and trucks brake for red and pull away on green. For a **Green start**, stop in your lane just before a red light, wait a moment, then accelerate in the first 0.77 seconds of green. This restores up to 16% nitro in free driving. Watch the poles on the pavement. A hard hit sends the signal arm down and costs some speed.

### Hangar

Open **Garage → Hangar** or **Events → Hangar** for a solo test ride. In Chertogi Goroda tap the district name, then **Hangar** to switch in your current solo, LAN or Global session. Everyone can choose a different ride. Reopen Hangar to return to the car you parked. Recovery returns a prototype to its launch strip. The test fleet sits outside the road car collection and competitive boards.

| Ride | Flying or riding |
| --- | --- |
| Volt · street bike | Lean to carve. Use the rear brake to tighten a turn or nitro on launch to lift the front wheel. |
| Halcyon · helicopter | Gas lifts off and accelerates, release to hover. Use Climb (handbrake) for extra height and Descend (brake) to land. |
| Comet · stunt plane | Hold gas for takeoff, release for level cruise, brake to dive. Use Roll (handbrake) above 5 m for a barrel roll in the steering direction. |

The handbrake also uses **Space** or **Square** with the default bindings. The cockpit camera on prototypes is an unobstructed forward view. Return to your car to enter passes, Last Light, daily challenges and horn duels.

### City, garage and mountain drives

The **Drift score** switch controls the live pink and cyan slip gauge in the city and in free drift. Passes always show the gauge until you return to town. Its pointer shows the direction of the slide, even before a scoring combo begins. The gauge works with City challenges off. Academy exercises keep their teaching aids.

In solo **Highway** or **Switchback**, tap the circular arrow (default keyboard: **X**) to straighten a grounded car without restarting the run. The same action is available at **Pause → Recover car**, even with the HUD button hidden. You keep your distance, score and remaining nitro; the current combo ends. On Highway the car waits if there is no clear lane.

Tap the circular arrow in the city toolbar to recover on a recently crossed street or at the current starting spot. Recovery interrupts timed attempts. Fast crests unload the tyres and landing forces follow the slope.

- Select **LAN → Chertogi Goroda** on both devices. Discovery uses a shared public network identity. For isolated routers with different exits, open **Party → Link home devices · Copy link** once and open the link on each other device. It saves the group automatically in that browser. Anyone with the link can see its rides. Reset under Shared group → Auto. Internet is required for discovery.
- **Events → Last Light** launches a solo city knockout. For a shared round use **City map → Explore → Last Light**. Tap **Join** during the nine-second grid window. The last driver standing wins. Honking within 48 m starts a knockout immediately. **Incoming duel** names the challenger. Beat the gold **VS** car to the gate to stay in. Green charges refill nitro and raise power up to level five. Stay inside the moving ring. In the final sprint, beat everyone to the gold gate. Tap the small map for live standings or to retire to free drive.
- **Lobby → Driver profile** tracks Last Light rounds and wins, Storm Run clears, and duel wins split between knockouts and street races. These counters start on this device with this update. Earlier runs had no saved win history for these events.
- **Bots** beside Last Light switches between a full ten-car field and a drivers-only round. Bots can take the kerb on an open corner, with visible body roll and twin tyre marks. The first driver to open the grid sets the rule for everyone entering that round. If you enter alone with bots off, **Storm Run** gives you 90 seconds to grab three charges, then 53 seconds to reach the final gate. Your selection is saved on this device.
- In Chertogi Goroda, sound the horn within **24 m** of another driver for a street duel. Use the movable speaker button, **H**, or **D-pad Up**. Honk back or tap **Race** within eight seconds. Chase the pink flag and pass through the checkered ring before the other driver. The city stays open to everyone else.
- City quick play starts immediately. The remaining driver in a two-person open ride can continue driving while matchmaking reconnects. An empty ride has no permanent host. Pause ghosts your car. Use **•••** for quick messages. Custom messages require mutual friends in open rides.
- **Lobby** in the top bar opens the driver profile. Edit your nickname, check local MMR, create a room, or copy a group link. Once joined, either side can launch an eligible event from Party. Groups of three or four use Highway or City. Local parking is saved on pause and exit when grounded outside daily runs.
- Tap the vehicle name in Garage to browse 33 models. **TAXI RAMANCHIK** is a rear-drive city taxi with a boxy fleet body, a mismatched door, a checked belt and a two-line roof sign. **ZXC mobile** pairs a high-revving V8 and a 49-degree rack with a torque-limiting rear differential. Start in Sport, flick into a long turn, release the handbrake and hold throttle to carry the slide.  Bingo is a 579 hp ladder-wing drift tuner: a short handbrake tap starts a slide; ease off opposite lock as the rear settles. Also try the Nightclaw supercharged widebody, Emberjack open-engine hot rod and Sundial number 77 oval racer. Open **Finish → +** for custom paint. Slide the channels, or tap the hex code to type a value. Apply saves it. Cancel, the close button and tapping outside restore the original color. Under **Finish → Plate**, type up to eight Latin or Cyrillic letters, digits or symbols. The plate follows you across cars. Older saves use the selected car's plate or the first non-empty one in collection order. It is visible to other drivers, so avoid personal information. Clear the field to restore HIGHWAY. Hold Square to rev. Use L1/L2 for the previous model or R1/R2 for the next. Change driving bindings under Settings → Drive. Standard Xbox, PlayStation and Nintendo layouts use browser mappings. For unmapped USB or Bluetooth pads with at least two axes and four buttons, use Generic controller to select physical inputs. The raw layout is shared on this device. City drift score can be hidden in Drive without changing scoring.
- Districts blend from deep twilight to moonlight. Three eastern 360 m squares have speed traps. Find Solstice Square under Signal East, Little Giant Wood under Glassline and Orrery Court under Night Basilica on the map.
- **Downhill** keeps the route percentage without a turn-by-turn panel. Choose moonlit shrines, sandstone mesas, firefly bamboo, a tidal viaduct, violet crystal spires, floating gardens, a foundry or the aurora. The original eight routes support standalone Solo, LAN and Global quick play. The seven additional roads are single-driver starts, with Global records when Global is selected. The eleven with city entrances are still available together in a current-build city room. Choose the same route on both devices. Look for the secret arches in **Chertogi Goroda**. The small left portal starts a descent at the summit. Drive straight to climb the mountain yourself. The road continues through the tunnel straight back to the same street. A crew can split up or regroup on a pass without leaving the room. Hold brake at rest to reverse in solo practice or choose **Pause → Turn around**. Timed challenges and tandem use Midnight Touge. The wider road starts a new record version.

Visit **Firefly Fen**, **Opal Garden**, **Ember Vale** or **Pearl Cathedral** in [Chertogi Goroda](docs/CITY.md). Drive under three arches in order to play a melody and refill nitro. Watch for elevated trains between the towers.

For Global free driving, choose the same map on both devices. Highway joins an open ride first and hosts if none is available. Highway and Free Drift match the starting world too. Downhill matches downhill practice only. Use Public on both devices or enter the same shared group to meet specific friends. **Party** still lets you pick a host manually. The online count includes drivers without an open seat.

For a lobby, open **Party** on each device. Pick a nickname, hero and car. Your paint, rims and stripes appear on the other screens. A green dot and **1 online** mean one other game is visible nearby. The count can change when a driver joins a room or backgrounds the game.

| Mode | Drivers | Goal |
| --- | --- | --- |
| **Open LAN or Global** | 1–2 | Start Highway, Chertogi Goroda, Downhill or Free Drift and let one guest join mid-drive. |
| **Chertogi Goroda** over LAN or Global | 2–4 | Cruise the seamless city and take the glass tower jump together. |
| **Free Roam** over LAN or Global | 2–4 | Ride together, jump ramps and link passes. Unlimited hits and no finish line. |
| **Free Roam** over Short code or Hotspot QR | 2 | The same free ride for a pair. |
| **1 km** or **3 km** | 2 | Cross the line first. Distance decides if both drivers crash out. |
| **Last car** | 2 | Outdistance the other driver in traffic. |
| **Drift** | 2 | Score the most points in one lap of Switchback. |
| **Downhill** | 2 | Drive the pass together or race against the clock with guardrail penalties. |
| **Tandem** | 2 | Share a drift chain through the hairpins of Midnight Touge. |
| **Ghost · 1 km** | 1 | Beat the fastest replay saved on this device. |

During a city ride, open **Quick chat → Lobby** (keyboard **T**, gamepad **D-pad Down** outside mountain passes) for live driver cards, their cars and regroup controls. **Show on map** takes you to the same drivers on the map. The ride stays connected while the car slows down.

Open the district name or **M** and choose **Drivers**. Pick a numbered driver or use their name, then **Join** to regroup on nearby clear ground. Party hosts have **Bring** and **Bring all**. Public matchmaking only permits a host pull between verified friends. Regrouping resets a live challenge and never credits the skipped distance. **Explore**, **Pins** and **Records** keep navigation, activities and scores separate.

Tap the music control to open **Afterglow FM**. Switch live stations or return to the local soundtrack. The player shows on-air metadata when available and includes a 0–200% music slider. The iPhone stream uses a bounded MP3 decode worker. The upper half of the dial raises quiet tracks more strongly. A single soft limiter catches peaks from the combined engine and music mix at the speakers.

The city map has nine equal districts. Abyss Choir spans five northbound streets, including two outer coral gardens. Look for pedestrian courts, fountains, phone booths, bus shelters and breakable fences off the road.

### Start driving while a friend joins

**Solo · LAN · Global online** controls all three preview cards and **Events → Free Drift**. New players start in Solo. The game remembers your choice, including existing LAN and Global saves.

- **Solo** turns off title-screen discovery. Offline drives still work.
- **LAN** tries a direct connection first. If a second router or an isolated access point blocks the route, the game can use an encrypted online bridge.
- **Global online** lists public rooms through the bridge. Anyone can join an open ride. To meet friends separately, open **Online → Use a shared group** and set the same unique 3–16 letter or digit name. Both LAN and Global have their own remembered group. A name is a discovery filter. Choose a manual room to approve guests.

Use the arrows beside your car in the lobby to switch models. Guests can switch before pressing Ready.

On touchscreens, open **Settings → Controls → Move driving controls**. Drag the pad or individual buttons, then tap **Save**. Select a driving button and choose **Copy** to add independent buttons for the same action (for example, two Gas or Brake buttons). Move or resize each copy separately; removing a copy does not remove its original. **Snap** aligns centers and edges with other controls, safe margins and screen axes. Tap it to switch to free placement. Each road shares one layout across Solo, LAN and Global. Input modes and screen orientations still have separate positions. **Reset** followed by **Save** restores default positions. Fast steering and pedal taps are buffered independently between samples.

A matching driver can tap **Ride** to take the open seat. Tap **LAN** or **Global** in the ride to add each other, chat or challenge a friend. **Ping Hub** measures the room server while you are alone. Once someone joins, **Ping Host** or **Ping Peer** shows the actual round trip between players. **Ping Max** shows the slowest guest. A dash means no sample is available. **Leave ride** lets a guest go without stopping the host. **Lobby** keeps a pair connected to change rules.

Open your **driver badge → Last visits** in Global to see up to 24 recent drivers in the selected group. Times use the clock on your device. **Show my visits** removes your entry from that group on the next successful menu connection and stops new entries when off. City leaderboards keep the model driven for each new result, including Daily sprint in Global. Older scores can have no model.

![Four Global drivers in Chertogi Goroda with a live latency meter](docs/global-city.webp)

![Two friends chatting and choosing a duel while driving](docs/open-ride.webp)

### Start a group ride with approval

1. Update every device and keep Highway open. Select **LAN** for the same Wi-Fi or **Global online** for internet play. Open **Party**.
2. The host opens **Rules**, chooses **Highway**, the world and **Traffic**, then taps **Create LAN** or **Create room**. Active drivers always make contact.
3. Guests tap **Join** beside the host’s name, one at a time. The list refreshes every eight seconds. Tap the circular arrow for an immediate refresh. The host checks each nickname and taps **Accept** or **Decline**.
4. Once everyone is in, each guest taps **Ready**. The counter lights up on the first confirmation. **Ready 3/3** means all three guests are ready. The host taps **Start ride**. Changing the rules or group membership resets readiness.

![Two rooms discovered over Wi-Fi](docs/lan.webp)

Brake to a stop and release to wait for friends. Traffic steers around parked cars. Tap the **mirror** to look back, or hold it for a quick glance. If a driver gets at least **160 m** ahead, use **Catch up** to rejoin behind the leader with two seconds of protection. It ends your chain and switches off Auto. Skipped metres earn no points or driving distance in your stats. **Ghost pause** stops your car in free rides. Friends can keep driving through it while you use the menu or watch a replay. On return, contact with players is disabled for 1.25 seconds. In races and Tandem the brakes engage and the clock keeps running. **Lobby** still brings everyone back to the room.

![Two drivers on the eight-lane Free Roam grid at sunset](docs/free-ride.webp)

### Duels, friends and ghosts

For a duel, choose a competitive format with one guest and tap **Start duel** once they’re ready. The host can set one or three lives for highway races. With three lives, a hit costs speed and a heart, then your car flashes for two seconds of protection. Car-to-car contact costs momentum without taking a heart. Tap the **MMR** trophy in Online to see your head-to-head record. Ratings start at 1,000 and change by 20 for a win or loss.

In a two-driver lobby, tap **+ Add friend** and have the other driver tap **Accept friend**. Next time, select the same network and group and open **Lobby → Friends**. Tap **Invite**, then the other person taps **Accept invite**. This ticket expires after 60 seconds and admits one driver. Room discovery alone does not grant admission. The invited guest can also start a ride. In Chertogi Goroda, the host can use **Drivers → Bring all** to gather the group.

For a solo time trial, open **Online → Ghost · 1 km** outside a room. Hit **Start sprint** and move to start the clock. The course is fixed and traffic-free. Meet in a two-driver lobby to exchange personal bests automatically, then leave and choose **Race ghost** to compete later. First place is the fastest time on your device. Ghost sprints and Free Roam leave MMR unchanged.

See the [multiplayer guide](docs/MULTIPLAYER.md) for QR pairing without internet, short codes, shared records, data exchange and troubleshooting.

![A two-player duel with three lives](docs/duel.webp)

## Choose how the car feels

Open **Settings → Drive** or **Pause → Drive**. New players start on driver-led Sport. **Noobies** keeps the previous Sport steering and handbrake assists, with the same acceleration. It has separate local City scores and does not submit public records. One driving style follows you between rides. City and mountain practice require free steering, so Classic uses the last Sport, Pro or Noobies choice there. Earlier Classic profiles keep their lane assistance on the original roads. A mixed run can be resumed but cannot claim a record. Each preset has separate records. The 1 km ghost sprint uses Classic. Instant LAN and Global highway and city rides use each driver's own style. In a custom room the host sets **Online → Rules → Handling** for the session. In Free Roam or Chertogi Goroda, choose **Personal** to let each player switch independently. Downhill practice and shared mountain rooms also offer Noobies; solo timed and drift challenges keep their fixed stock Sport setup.

- **Classic** keeps the original lane guidance and pedal gestures. The table below describes these controls.
- **Sport** uses independent tyre forces and yaw, with more help catching a slide. Try a short tap of E-brake on corner entry and ease the throttle back in.
- **Pro** reduces steering and traction assistance. Too much throttle while turning can spin the car.

In Sport and Pro, drag diagonally for progressive throttle or braking while steering. Lift to coast. Use the separate **E-brake** and **Nitro** buttons. On a keyboard use WASD or arrows, Space for the handbrake, Shift or N for nitro and F for gas lock. Braking cancels gas lock. Advanced controls include a left-handed layout, a pinned pad, sensitivity curves, dead zone and assist sliders.

**Burnout and donuts (modern handling):** at a standstill, hold Gas and Brake together to spin the driven tyres against the holding axle. Keep both pedals down and steer to turn the burnout into a donut. Lift either pedal to return to normal driving. The assist fades as speed rises. Use separate touch pedals in Arrows mode, W+S (or ↑+↓) on a keyboard, or the controller’s assigned Gas and Brake buttons. In all live modern-handling driving modes, hold **Donut / Burnout** (default keyboard: **E**) near a standstill to request those same two pedals, including in Thumb mode, races, mountains and online rooms. Add steering for a donut. Releasing the button does not alter your normal pedal or Gas Lock settings. Split-screen uses independent E/N holds by default; Classic and historical physics versions without physical line-lock remain unchanged. See [the mode and input contract](docs/held-burnout-control.md).

In **Garage**, hold the rev button or **W** to hear the selected car in neutral. Tap for a quick throttle blip. Release at high RPM to hear the exhaust on overrun. Reduced motion keeps the car still and suppresses the flash. This preview uses the Engine volume slider.

In **city Sport**, a developing slide eases the steering into a natural catch. Release the handbrake and point the wheels toward the exit. Use **Countersteer** in the control settings to reduce the help. Mountain handling is unchanged.

In Sport and Pro, use the throttle to unload the suspension over a crest. The car keeps its heading and pitch momentum in flight. A little throttle raises the nose and braking tips it down. Landing across the slope loads one side first. Straighten the wheels before touchdown to limit scrub. For a sequence of natural jumps in **Chertogi Goroda**, drive north along the first avenue east or west of Helios Plaza. Adrenaline uses the same road contact and landing system.

In **Garage → Body**, **Vinyl** or **Tuning**, drag the car or scroll over it to rotate the preview. Scrolling over the panel still scrolls the controls. Click the model name for the collection, use the arrows to browse, Enter to select and Esc to return to the garage.

Open **Garage → Specs** for measured straight-line figures. Tap a value for its test conditions. **Tuning** saves Street, Drift, Grip, Highway or custom settings independently for each car. Open **Parts** for all six mechanical systems on one fitting board. Tap a part to fit it; the highlighted choice is the installed one. **Adjustments** opens the matching system when it has controls. Performance changes apply to solo Sport and Pro. See [physics](docs/PHYSICS.md) and [vehicle profiles](docs/VEHICLE-PROFILES.md) for the equations, trade-offs and reproduction steps.

## Cars and solo driving

Tap **Settings → Drive → Highway world** or the world name in **Events** to cycle through **Sunset Isles**, **Neon Deep** and the sunken spires of **Moonfall**. Each car remembers its finish. Its individual tail lamps cast light on the road as the body rolls and slides. Tap **Speed**, **Power**, **Grip** or **Slide** in **Garage** for an explanation of the Free Roam values.

| Car | Handling in Free Roam |
| --- | --- |
| Veloce | Balanced V12 and the baseline for the power gauge. |
| Kaido | Quick steering and plenty of grip for slaloms. |
| Riot | A supercharged V8 with strong acceleration and a loose rear. |
| Orbit | An AWD wagon with the fastest launch, most grip and lowest cruising speed limit. |
| Vesper | A high-revving V10 with the highest speed limit and the widest braking slides. |

![Moonfall's submerged Gothic skyline](docs/moon.webp)

**Settings → Drive → Free ride weather** selects Cycle, Clear, Rain or Mist at launch. In the city, open **Map → Weather** (the rain cloud on narrow screens). Choose a sky or mix rain, snow, thunder and fog. Use **Apply** in Solo or **Set for all** in a shared ride. Any driver in the city can change the weather, including on an attached mountain. Weather changes end active scoring attempts. Select **Cycle** to return to automatic showers.

Wet and snowy roads reduce grip. **Settings → View → Weather FX** controls rain streaks, falling snow and flashes locally. Reduced motion also suppresses lightning. **Wind & water** controls weather sound. Custom Highway and city rooms can choose a starting forecast under Rules. Duels, lessons, timed runs and ghost sprints stay dry.

**Settings → Drive → City handling** selects the city's setup. Choose **Downhill** for mountain steering, throttle and boost response while keeping the open map and reverse. It shares the standard records and leaves the standalone preset alone. **Settings → View → Downhill camera** is independent and off by default. It follows the road through city passes, then hands back to the street camera. The switch leaves cockpit and bonnet views alone.

**Adrenaline** gives the city a separate, deliberately exaggerated driving style. Enable **Settings → Drive → City handling → Adrenaline** or choose **Pause → Drive → Adrenaline** in the city. Turn hard under throttle to put the rear axle into a slide. Switch sides to link corners. Straighten and tap nitro at the mint prompt for an extra burst. Try it on the three rooftops and on the long Tape Beach ramp. City records stay separate, and the switch leaves your highway and mountain settings in place.

At high speeds the city camera sits lower and widens its view. **Settings → Camera → Camera shake** starts on across all roads unless you previously opted out. Speed and boost gradually excite the camera mount, with less motion in the cockpit. Road vibration fades in flight. **Low motion** disables both the vibration and the dynamic speed effects.

**Chertogi Goroda** starts on the Glassline runway. Accelerate straight ahead without nitro to fly through the building. Tap the district name or press **M** for the city map. Select a district, choose a stop and tap **Go now** to start there, or **Guide me** for a bearing. **Clear guide** removes it. **Pause → Retry spot** returns to the approach. Hold the brake at rest to reverse. The default is Sport, shared with Downhill. The city has a shorter boost response, a wider speed-dependent chase view and stronger exhaust flares. Low motion calms the lens. Routes wrap across a 2.16 km square with ridges, switchbacks and hillside boulevards. Riders share positions, including flights and roof landings. Online cars exchange impulses when their bodies and heights overlap. Pausing temporarily ghosts the parked car. The city leaves your highway checkpoint intact. In **Abyss Choir**, follow gold up to **Sunken Observatory**, cyan through **Whalebone Vault**, or pink down into **Pearl Trench**. Switch routes at the cross streets and continue north across the seam toward Tape Beach. The rose window, island waterfalls, street signs and giant orchids double as landmarks.

Look for the record store and noodle bar on the starting street. In Helios Plaza you can knock over a cafe table, send cans flying from a vending machine or clip a bench. Friends see the same street breaks. Use **Replay** to revisit the moment for slow motion (in the bundled iOS app, exit the ride and select **Last replay** on Home).

The [city map](docs/CITY.md) includes a southbound **Sunrise jump** at Helios Plaza and other stops across nine districts. Drive through Drowned Court to ring the seven bells. Run nine gates at Signal East, drift through Asterion, measure a jump, play a chord in Abyss Choir or go through a scanning eye at speed. Open **Map → Records** for local results. The **Flow** tab tracks freestyle city drift lines outside the gates. **Challenges** turns off the markers, judging and result notifications on this device. Your friends can keep playing.

![City map and local radar board](docs/city-guide.webp)

**Free Roam** starts at rest. Hold gas to climb the hills, brake to a complete stop or coast between jumps. Your car gets light on the crests. Brake into a turn to step the rear out, then ease off and steer back to straighten up. A hit costs speed and breaks your chain. You can keep driving after any number of hits.

- Link passes, close calls, jumps and gold prisms within five seconds to build a multiplier up to 5×.
- Follow the slalom across adjacent lanes. Collect all three prisms in a set for a 450-point sweep before multipliers. The first two refill 12% nitro each and the third refills 40%.
- Swipe up on **Auto** in Classic to let the car pick gaps and pace traffic. Steer to override its line. Brake to take over completely. Auto can still crash.

![The eight-lane Free Roam route](docs/arcade.webp)

**Race** pits you against three bots. They check the mirror, anticipate cut-ins and make room for a faster pass. A side scrape costs speed. A square rear-end collision can end your run. Cruise is automatic. Pass again within nine seconds to build **Flow**. Passes restore 6% nitro, or 22% for a close call. Hit a ramp or a moving carrier to clear traffic. The longest distance wins. Outlast all rivals and keep chasing your personal best.

The cockpit wheel and the visible front wheels share a damped steering animation. During countersteer the animation follows the slide and the inside wheel turns more sharply. **Low motion** removes the extra visual travel.

**Events → Free Drift** takes you to the 1.68 km Switchback course. Steer into the first right-hander, tap the handbrake, then add gas to hold the slide. Countersteer to catch the rear. Link opposite turns within 1.55 seconds in Classic to build up to a 5× multiplier. A wall hit breaks the chain and costs speed. Keep driving.

**Sport and Pro** use [Drift scoring 2.0](docs/DRIFT-SCORING.md). Slide smoothly through the inside of a turn, hold the angle and reverse your steering for the next bend. Watch the angle gauge for clip zones, transitions and clean sectors. A 1.6 second grace window keeps the chain alive between slides. Older saves retain their scoring and records.

![A slide on Switchback](docs/drift.webp)

### Drift Academy

Choose **Events → Drift Academy** for eight short lessons. Practice an entry, catch the rear, connect two corners and match a cyan pace car. **Perfect lap** challenges you to cover all 1.68 km without touching a barrier. Steer to start, tap the circular arrow to retry, or use **Pause → Lessons**. **Show inputs** displays steering, throttle, brakes and yaw rate. Taking a lesson keeps your saved run and personal records intact. Sport is used when Classic is selected.

In Sport and Pro Drift, steer and pull down beyond full brake for a one-thumb E-brake. Slide back up to countersteer under power. Disable **Pull for E-brake in Drift** in advanced settings for conventional braking only.

![Matching the cyan pace ghost in Drift Academy](docs/academy.webp)

### Midnight Touge

![Lanterns and cherry trees on the continuous climb out of Chertogi Goroda](docs/connected-pass.png)

Choose **Downhill** to pick a direction and a road for free practice. **Events → Mountain trials** opens the full course selector. For two drivers, choose **LAN → Downhill** to cruise or select Downhill in a room to set up a duel. Tap **Run** to switch between a timed duel and free practice. Pick a direction and drive 2.4 km of mountain switchbacks through two tunnels, lantern-lit bridges and a shrine district. The road drops 139 m on the descent. Use your own setup in **Free practice** or run a fixed Sport setup in **Time attack** and **Drift challenge**. Tap gas to start. A brush against a barrier scrubs speed and rolls the suspension. A corner impact rotates the car around its centre of mass. Each guardrail hit adds two seconds in Time Attack. The fastest local run in each direction leaves a ghost you can chase on retry.

![Moon Gate at the top of Midnight Touge](docs/touge.webp)

### Midnight Car Meet

Start Free Roam alone or with friends. Tap **Meet** in the starting bays or **Park** at a roadside stop. Drag to orbit and change the camera height. Switch between nearby cars to see the paint, wheels and factory engine specs. **Group** fits the parked convoy in one frame. Use the camera icon to save or share a photo without the HUD. Tap the horn to say hello.

The host can tap **Roll out** for a shared three-second countdown. Accelerate when you’re ready. Chase the gold diamond in the driver list and hold a close line behind the leader to refill nitro faster.

![A four-car lineup at Midnight Car Meet](docs/meet.webp)

### Tandem

Choose **Online → Rules → Tandem**. Tap **Lead** to swap jobs. Lead sets the line and Chase follows about two car lengths back. Match your white angle marker with your partner’s pink diamond and switch sides together for a 160-point bonus. Learn the route in endless practice, then try a 2.4 km team challenge uphill or downhill. [How to drive together](docs/MULTIPLAYER.md#tandem).

![Chasing a friend through the lantern gate in Tandem](docs/tandem.webp)

![Crossing Firefly Bridge on the descent](docs/firefly.webp)

See [the track and input verification notes](docs/TOUGE.md) for the geometry, course rules and test instructions.

## Instant replay

Open **Pause → Replay** or use Replay after a run in the browser. In the bundled iOS app, Replay is separated from Exit: return to Home and choose **Last replay**, which opens paused. Revisit jumps, near misses and slides from nine camera angles. Drag the timeline, tap a highlight or switch to half or quarter speed. Tap the picture to hide the controls. On a keyboard use **C** for camera, **H** for controls, **Space** for play, arrows to seek and **Esc** to return.

**Export** frames a photo or clip for a phone, landscape video or your screen. **Copy route** shares a link such as [Signal slalom](https://triple6xseven.github.io/highway/#ride/city/slalom). Video and sound depend on browser support. Use a photo or native screen recording when Record is unavailable. The [replay guide](docs/REPLAY-SYSTEM.md) explains the 30-second buffer, framing, sound and privacy.

![Midnight Touge in the instant replay timeline](docs/instant-replay.webp)

## Controls

On a desktop with a keyboard and mouse, the chase view puts speed, gear, engine RPM and boost in a winged dial on the right. The shortcut strip shows the current mode's controls. Cockpit uses the instruments in the car. A touch on a hybrid screen brings the touch controls back.

![Keyboard chase view in Glassline](docs/glassline.webp)

**Wheel** starts in Slide. Hold anywhere on the wheel for gas. Move left or right to steer, down to coast and farther down to brake. Slide back up to accelerate, or use the other hand for Brake and Nitro. **Controls → Touch → Thumb & wheel options → Rotate** restores direct rim rotation and inward coasting. Turn off **Hold wheel for gas** for separate pedals. Select **Thumb** explicitly to keep the pad in the cockpit.

On a fresh touch-only device, **Arrows** is the default; in City, Recover sits above steering when space allows. Choose **Thumb** for a visible fixed joystick on a fresh setup. Slide up to accelerate, sideways to steer and down to brake. **Arrows** shows separate pedals; hold an arrow to steer while sliding your other thumb from Gas to Brake, E-brake or Nitro. The game remembers explicit choices. Change them in **Settings → Controls → Touch**. In **Thumb & wheel options**, choose **Fixed pad**, **At touch** or **Anywhere**. The floating choices hide the center when no finger is on the driving surface. The center stays anchored until release. Hold Nitro to boost. Turn the extra push and pull gestures on or off under Thumb & wheel options. **Settings → Drive → Steering & assists → Steady touch** adjusts how much a small swipe changes the line at speed. Drag diagonally to steer and work the pedals together. In Classic Race, lift to settle into the nearest lane. Free Roam and Drift use direct steering. Adjust **Thumb size** from 90% to 400% in settings. The ring and action buttons have screen-dependent limits so they leave room to drive.

Tap the **drivers icon** or a standings row to hide the list. Tap the icon again to reopen it. The list sorts by live progress and keeps the final distance of a crashed driver. A temporary hit and a permanent crash have different indicators.

![Live distances and driver status in Race](docs/standings.webp)

Open **Settings → Controls → Keyboard** to change a driving key. Press the replacement key or Esc to cancel. Already assigned keys swap, and **Reset keys** restores the defaults. Garage and replay shortcuts stay fixed. The same panel is available during pause.

| Action | Thumb | Default keyboard |
| --- | --- | --- |
| Steer | Drag left or right | A / D or ← / → |
| Add gas | Slide up | W or ↑ |
| Brake | Slide down gently | S or ↓, also Space on the highway |
| Inspect parked cars | Tap **Meet** or **Park** and drag the view | Esc to return |
| Auto in Free Roam, gas lock in Race and Drift | Swipe up on **Auto** or **Gas lock**. Tap it or brake to cancel. | F |
| Highway nitro | Hold **Nitro** | Shift or N |
| Drift handbrake | Slide farther down or hold **E-brake** | Space, Shift or N |
| Switch Chase / Cockpit | Tap the camera | C |
| Look around while driving | Drag the upper view, release to recenter | Drag with mouse |
| Open or close the city map | Tap the district name or close button | M |
| Look back | Tap the mirror to toggle or hold and release in online Free Roam and the city | Hold V, or R outside free mountain passes |
| Restart a downhill or uphill run | Tap Retry beside the clock | R |
| Recover on a free ride or pass | Tap Recover | X |
| Honk / offer a duel | Tap the horn | H |
| Rewind during free rides | Hold rewind | Hold Q |
| Quick chat | Tap Quick chat | Y |
| Tune the previous or next station | Swipe the music control | [ or ] |
| Open the live city lobby | **Quick chat → Lobby** | T |
| Catch up on the online Highway | Tap **Catch up** when it appears | T |
| Pause or resume. Online pauses are personal | Tap pause or **Resume** | Esc |
| Browse cars | Swipe or use the garage arrows | ← / → |
| Start, retry or return to an online lobby | Tap the action button | Tab to the action, then Enter |

Tap **Settings → Controls → Touch → Steering → Motion**. Allow sensor access and hold steady to set neutral. If you have enabled Motion, the next launch restores it when you tap to play. Pause for sensitivity and **Recenter**. **Settings → Controls → Touch → Steering** also offers **Arrows** with separate pedals. Esc closes settings or the garage and backs out of pairing or the lobby.

Choose **Settings → Camera → Cockpit dashboard → Emerald** for green electronic instruments or **Classic** for analogue gauges. The choice is saved locally. Switch to **Cockpit** to see it.

![Cockpit view with an animated wheel and gauges](docs/cockpit.webp)

**Settings → Camera → Driver** adds a 3D seat view with a live tachometer and nitro dial. Drift into a bend to feel the gaze shift towards the exit.

![Driver view descending Saffron Ridge](docs/driver-seat.jpg)

## Progress and sound

Solo runs save on pause and every eight seconds. Choose **Save & exit** and then **Continue** in the main menu. One run is stored per browser profile. Starting a fresh solo run or restarting replaces it. Online sessions and ghost sprints preserve the solo save. Driving assists start off after loading a save. Settings, garage choices, roster visibility, driver identity, friends, saved challenge ghosts and records live in browser storage. Clearing site data removes them. Use the same browser profile to sync shared records on reconnect.

Each of the 31 road cars has its own synthesized two-revolution firing pattern, header resonance, exhaust, intake and mechanical noise. Audition them with Rev in the garage. The Hangar adds a high-revving bike, blade beats over a helicopter turbine and the prop pulse of an aerobatic six. These are original Web Audio voices. Engine load and RPM drive the mix. Kaido and Orbit vent their turbos on lift, Riot adds a belt-driven whine and the V10 and V12 climb through different harmonics. This is procedural audio. Playback needs Web Audio.

Choose **Settings → Sound → Classic** for the original 100 BPM soundtrack or **Afterglow** for the newer 126 BPM mix. Tap a track for a ten-second preview, tap again to stop. The selection stays on this device. **Mute all** keeps the saved levels. The **Music** slider sets the track or station volume. Open **Volume mixer** to adjust the engine, tyres, wind and water, nitro, impacts and landings, chimes and horn independently. Set any slider to zero to silence it.

## Phones and graphics

In Safari, choose **Share → Add to Home Screen**. Launch online once and let the game cache. Both orientations work. Landscape gives a wider view. The home menu stays quiet until a newer offline bundle is fully installed. Choose **New version available → Tap to update** to reload on that device. Close other Highway game windows first so an active ride is never forced onto a different release. If an older menu only says **Update ready**, close all Highway tabs and the standalone app once and reopen. Your ride is never reloaded merely because a new release is available. Reconnect if iOS clears site storage. Records and preferences stay local.

The game suppresses page double-tap and pinch gestures where the browser allows it. Device accessibility controls are independent.

**Auto** aims for smooth motion and starts at a lighter 30 FPS profile on Android phones reporting up to 4 GB of memory or four logical cores. When hardware hints are missing, Android starts with a moderate pixel budget. Other phones can fall back to 30 FPS under sustained load. The simulation still runs at 120 Hz. **Eco** reduces resolution and scenery distance. **High** and **Ultra** add bloom and up to 4× MSAA over FXAA.

**PC** is an explicit, reversible visual preset available on desktop and phones. It uses Ultra as its base and preserves your previous frame-rate, resolution, AA and range choices. Close-range asphalt (including City streets and connected downhill decks) gets procedural normal/roughness/height-field occlusion maps and parallax, including view-dependent depth on selected City walls and columns in PC Full. The local car adds metallic clearcoat and Fresnel, while City palms, pines, Orchid Maze petals and lily sheets get thickness-dependent Beer–Lambert light transmission through structurally identified foliage. Single-sample HDR bloom on supported desktop render targets retains the original palette using a hue-preserving highlight rolloff. No global colour grading: iOS PC uses the same normalized colour resolve and bloom strength as stock Ultra; desktop HDR limits only highlights. PC uses FXAA instead of MSAA (or no smoothing when explicitly selected), without altering the saved AA on other presets; layered mist and procedural sunlight shafts provide an additional atmosphere pass (three grouped depth slabs on mobile, six on desktop). Layered aerial depth adds height-separated world-space fog strata and a periodic two-layer sky canopy with shared cloud openings. City and solar passes use their authored world light direction; Highway uses its actual decorative optical sun without treating it as the shadow axis. It respects dry/wet weather and excludes orbital scenes; no additional geometry, draw pass or render target, two existing sky-atlas taps only on eligible sky pixels. Toggle Layered aerial depth separately; car and foreground stay depth-tested. The same slabs now carry district-tinted low fog, light scattered by the car headlights and localized lantern scattering at Mount Lyra, without another pass. Up to three actually submitted, intact City street lamps add downward warm light and wider haze scattering using the same atmosphere slabs, with no new geometry, textures, or draw calls. Toggle City lamp scattering separately in Experimental Graphics. City direct material lighting shares the same actual light list with the atmosphere and uses one bounded Lambert/GGX forward shader on nearby roads, selected opaque masonry and player paint (independent of clearcoat). Compact evaluates at most two lamps, Full at most three; an AABB and per-light range tests skip unrelated fragments. No additional target, texture, pass or local shadow map; direct highlights are not a full deferred/clustered renderer. The shared material response and bounded light selection follow the design principle described in [Capcom’s CEDEC 2016 RE ENGINE lighting presentation](https://www.docswell.com/s/CAPCOM_RandD/ZJLVPJ-cedec2016), adapted to our forward WebGL renderer rather than copying the engine or its G-buffer.

During a ride (not the menu), Full/Auto reflections enable the highway ocean's fixed-tick ripple field, shallow caustics and small mirrored-camera reflection pass at up to 8 Hz. With automatic car shadows, two camera-fitted 512² depth cascades cast actual PCF-softened shadows from opaque vehicles onto the road and supported City/pass materials only where the authored scene has meaningful direct sunlight. The shadow fades with the night/overcast/water grade, is weaker at sunset, and skips dark courses and tunnels entirely. Existing contact shadows remain independent. Full-quality tyre smoke integrates six samples of 3D density through each bounded puff. In an exterior chase view, localized screen-space heat refraction follows the actual exhaust outlets and excludes the player's projected body and tyres. Visible, fully opaque rivals on the regular highway/downhill path get a four-sample object-only temporal shutter: previous positions are reprojected in the current road frame; the local car and unrelated geometry remain sharp. The PC camera uses these scoped effects instead of the original radial rush blur.

The **PC full** desktop path additionally derives scene-wide screen-space ambient occlusion from the actual opaque depth texture: eight view-space probes within a 1.15 m radius, at no more than one-quarter of the scene pixels (600k cap), with depth-guided reconstruction. Bright emissive light is protected and cockpit overlays are excluded. Foreground tyre smoke stores its remaining optical transmission in the existing scene alpha channel, so occlusion behind a dense plume cannot incorrectly darken the plume; no extra target or pass is needed. The same two shadow cascades admit nearby real City building side faces and bounded near trees (at most eight environment draws and 12,000 triangles per cascade), using a separately owned filtered geometry cache and receiver-plane depth correction to suppress wall self-shadow acne. Sunlit ordinary standalone and connected downhill sections also contribute their actual substantial static side faces, reusing the existing bounded section cache and the same two maps; their vertex-colored bodies receive corrected surface shadows. No pass geometry enters the compact preset or a night/overcast/tunnel frame. Desktop City sunlight shafts sample these light depth maps to attenuate direct scattering behind available casters without changing ambient fog. Nearby opaque City rivals and up to one nearest visible sedan and truck per frame also use the per-object shutter, keyed by actor identity rather than changing instanced row number.

With Full/Auto reflections, a desktop City or supported downhill car also samples a real incremental environment cube. It captures nearby selected authored static City side faces and trees or static vertex-colored downhill sections with simplified baked-color lighting into two 64² RGBA8 cubes, one face per frame, publishes only after all six faces and mips are ready, and invalidates on teleport/stale movement. Downhill capture reuses the existing spatial block index (4,096 examined windows and 48,000 examined triangles maximum; 9,000 captured static triangles), including nearby blocks outside the main-view draw range of admitted resident sections. Explicit section transforms avoid touching the scene's live matrix cache. Standalone road-origin movement is measured in stable route coordinates; reflection lookup rotates to the frozen capture axes as the road bends. Occupancy alpha retains the analytic sky for empty directions. Roughness, Fresnel and the captured color modulate only the close hero's clearcoat; menu, regular highway, Simple reflections, compact and unavailable probes keep analytic reflections. Eclipse/Bassline's animated/custom-material sections are intentionally excluded. The proxy uses its own bounded geometry (12,000 triangles total, up to 8 sources) and never renders the live car or recurses through ocean mirrors.

Desktop Full also applies the shared normal/roughness/AO atlas to selected opaque City façade side faces, evaluates up to three secondary light-density samples per primary smoke sample for directional self-attenuation (at most 24 density taps per fragment), clips the view ray at real scene geometry using one lazily copied single-sample depth buffer per smoke frame (4.2M-pixel cap, shared by player and remote smoke, never on compact), and permits one fully opaque ordinary Highway traffic instance per body batch to use the same bounded shutter, preserving the selected row's exact livery and brake values.

**PC compact** on iOS and Android retains the earlier PC material, atmospheric and vehicle effects without these additional desktop passes. The preset does not silently unlock them through a manual graphics lock.

Regular presets keep their original material paths. Battery Saver and Light Effects suspend PC enhancements. With adaptive quality, level 1 retires costly additions (shadow maps, ocean mirror/ripples, layered atmosphere, volumetric tyre smoke, heat and rival shutter), while level 2 also sheds PC materials. The telemetry overlay distinguishes PC full, PC compact, PC light and PC off while the preset remains selected; the copyable extended timing detail records transitions, actual framebuffer, AA, full tier, AO, reflection readiness, actual solar shadow strength and other desktop feature flags, without changing the existing server upload schema. iOS PC with adaptive quality starts at a maximum 2× CSS scale before the saved resolution slider; a locked PC setup retains its selected pixel budget. PC is intentionally not an FPS optimization; a phone may be slower. Disable PC to restore the previous setup. In **Settings → View → Experimental Graphics**, separately toggle the PC surface maps/parallax, façades, car finish, foliage transmission, SSAO, directional cascades, ocean package, dynamic car reflections, fog, City god rays, tyre smoke, heat distortion, object motion blur, and bloom. The ACES and saturation controls have been removed; old saved grading overrides are discarded. In **View → Camera optics**, Wide Fisheye starts on while driving (70% strength on a fresh profile). Legacy stock profiles inherit Wide; an existing OG selection is kept. Turning either lens off restores the stock camera and stays saved. Chromatic aberration starts off. The new wide lens expands the actual camera field of view and bends the full image with a bounded radial projection; OG retains the signed original. The two fisheyes are mutually exclusive. World labels follow either lens while the HUD remains sharp. Chromatic fringe is restrained to the edges. Heat distortion and the player’s contact/cast shadow default off. The player shadow toggle applies to every preset; other vehicles and world shadows retain their own settings. These controls persist across normal presets and can be reset independently. Compact still cannot unlock desktop passes. Surface maps, car finish and ocean are master switches; normal, roughness, material AO, parallax, Fresnel, flakes, ripples, caustics and planar mirror can also be toggled separately. Leaf translucency/subsurface and soft/cascaded shadows are paired implementations. Desktop depth for smoke or heat remains available with SSAO off, without executing the SSAO pass.

The SSAO path covers visible depth only, not hidden/off-screen geometry or indirect light. Road parallax and its material AO are local approximations, not displacement. City/pass directional shadows are bounded to admitted static side faces, City near trees and local opaque cars; roofs, horizontal terrain, distant or deforming structures, and the rest of the world are not full-scene casters. Atmospheric shafts are sliced single-scattering with the same bounded cascades, not a full volumetric shadow simulation. Leaf transmission is authored thin-sheet optical transport, not measured volumetric multi-scatter. Full-tier smoke integrates only density before the first actual opaque surface, within the depth-copy budget; compact and unavailable/oversized targets retain center-plane occlusion. Within-puff light attenuation does not account for shadows between separate puffs. Full desktop heat refraction reuses the already-owned opaque scene depth, reconstructs the projected wake in view metres, attenuates intersections, rejects nearer displaced samples and protects the FXAA footprint. Two-scale advected curl keeps the hot air localized; AO and bloom follow the refracted source. Compact retains the original projected mask. This is not a fluid simulation or a transparent-object depth buffer. The shutter uses bounded interleaved temporal samples of observed translation, not a full-resolution velocity buffer; it does not include every traffic vehicle, rotating wheels, or animated scenery. The environment cube is localized, resident-source-only and simplified, not an unrestricted physically based reflection of the whole world.

**Vehicle headlight surfaces:** PC graphics projects the two moving headlamp fans onto nearby pavement, selected opaque City façades, and the ordinary terrain batches on standalone and connected downhill routes. The light follows the presented vehicle transform, responds to surface orientation and wet roughness, fades by distance and daylight, and is separate from fog and street-lamp lighting. Orbital and submerged scenes are excluded; kinetic scenery retains its own lighting. No additional framebuffers or draw passes; no headlight shadow map. The sharp headlight contribution in volumetric fog is evaluated per fragment rather than on the coarse atmospheric grid to prevent visible polygons; the broad fog grid and depth testing remain unchanged.

City keeps the existing bounded predictive tile cache, including active low-speed steering and camera turns. At most one speculative tile is prepared between visible uploads; prediction never changes submitted geometry. The explicit City loading sequence also prepares the local recovery crest texture, material and shared quad in separate bounded callbacks, leaving normal gameplay and background loading untouched.

On high-density landscape iOS, default Auto surface controls in adaptive High/Ultra now start at up to 2× CSS size and FXAA. Explicit anti-aliasing, resolution and frame-rate settings or disabled Adaptive retain their prior ceiling.

**Advanced cameras:** Open **Settings → View → Camera → Advanced cameras**. Choose any of the five original views or thirteen experimental mounts. Add or remove views from the Camera button cycle, drag the grip to reorder, or use the up/down arrows. Restore the original five at any time. The selection and cycle are saved locally; advanced rigs affect the normal single-player view, not split-screen or replay. Help ten times unlocks the extra local log panel and a session-only Developer camera lab with six skate-filming-inspired test mounts. It does not modify the saved camera order or selected preset. Help displays the executing Build ID. Pause remembers the last settings tab and its scroll position until the page closes. **View → Camera optics** offers a 0–100% camera-wide slider and an independent OG toggle retaining −1600% (inverse) through +1600% (barrel); resetting restores 70% wide and +50% OG. The drive lens never affects the title/garage/settings preview. The independent VHS DEMO button applies a full CRT raster, delayed chroma, curved glass and tape tracking to the title backdrop, including Settings and Events; projected car and driver silhouettes and HTML controls remain protected. It is off during driving and Garage.

Only one graphics setup is active. Choosing a preset saves manual changes under **Custom**. Battery saver temporarily replaces the setup with light effects and a 30 FPS cap. Tap it again to restore the previous setup. Rain FX, camera motion and HUD switches are personal settings independent of the preset.

Open **Settings → View → Advanced graphics** to change the frame rate, resolution scale, anti-aliasing, car shadows, wet reflections or effects. **Unlimited** removes the game’s driving frame cap and draws every available browser animation callback; the display refresh, browser and rendering workload still limit the actual rate. **Battery saver** limits driving to 30 FPS and the showroom to 12 FPS. **Telemetry** shows frame times, received callbacks per second, rendering load, slip, yaw and online latency. The game adapts to frame timing. It cannot measure device temperature. Paused scenes redraw on changes. Rapid changes share a delayed resize and one renderer.

**Draw distance** has its own Near, Auto and Far switch. Auto eases out distant detail under sustained load. Far keeps road scenery out to 428 m and simple city silhouettes out to 680 m, with fine street detail closer to the car. These are fade limits, not the distance at which a hazard first becomes visible. [Rendering notes](docs/PERFORMANCE.md).

## Development

Use Node.js 24 and npm. The production build targets Safari 16 and requires WebGL 2. See [package.json](package.json) for the pinned Three.js, Vite and Playwright versions.

```sh
npm ci
npm test
npm run dev
```

For browser checks, build the release, verify its offline cache under `/highway/`, then serve the production preview.

```sh
npx playwright install chromium webkit
npm run build
node tests/release.mjs
npm run preview -- --port 5183
```

In another terminal, run the browser checks against that preview.

```sh
npm run smoke
npm run smoke -- http://127.0.0.1:5183/ webkit
node tests/arcade-smoke.mjs
```

The Node suite includes ramp edges and landings, all five builds, shared traffic, catch-up distance, four-player contact, ghost validation and record merging. Browser checks cover input, save restoration, graphics switches, offline restart and Chromium WebGL recovery. See [multiplayer checks](docs/MULTIPLAYER.md#verification) for the separate WebRTC scripts and physical phone checklist. Inspect `window.highwayReport()` for live diagnostics.

### Technical notes

- [Race](src/race.js), [Free Roam](src/arcade.js) and [Drift](src/drift.js) run at 120 Hz independently of rendering. To port the handling, feed the same steering axis and gas, brake and nitro flags to `step(dt, input)`. Read the road-relative pose, slip and suspension state after each tick. Distances are in metres, angles in radians and time in seconds. The tests exercise the simulations without a browser. An Unreal port would need a native implementation and coordinate conversion.
- Clients share the course seed and simulate locally. In a group the host forwards guest car states. The host resolves competitive results. In Free Roam the host also resolves [player contact](src/ride-contact.js) and sends each impact once. A shared clock keeps the traffic moving even when one driver stops. Network delay can cause brief differences in how traffic steers around a driver.
- Three.js and WebGL 2 draw the world. Canvas 2D handles the wheel and gauges. Web Audio synthesizes the music and driving sounds.
- [Rust](scripts/road.rs) generates the highway ribbon in fixed WebAssembly memory. The compiled [module](public/road.wasm) is included. Rebuild with `rustup target add wasm32-unknown-unknown` and `npm run road`.
- Rebuild the palm and manta meshes with `blender --background --factory-startup --python scripts/islands.py` using Blender 5.3. The [ZXC sprite](public/zxc.webp) depicts a 27-year-old driver created with OpenAI ImageGen using [this prompt](scripts/driver.txt).
- `npm run build` generates `dist/`. The offline build includes the game license, third-party notices and a service worker that verifies asset hashes before replacing a cached release. GitHub Actions runs the unit suite, builds the game and launches a Chromium offline drive with `node tests/release.mjs` before publishing `dist/` to Pages.

## License

The [Personal Play and Source Viewing License](LICENSE) permits viewing the source and playing unmodified copies for personal, noncommercial purposes. Modification, redistribution, sale and commercial use of covered material require written permission.

Third-party notices cover [nanomp3-core](public/nanomp3-license.txt), [Three.js](public/three-license.txt), [Space Grotesk](public/space-grotesk-license.txt), [Mr Dafoe](public/mr-dafoe-license.txt), [qrcode, dijkstrajs and jsQR](public/qr-licenses.txt) and [PeerJS and its dependencies](public/peer-licenses.txt).

### Rearranging the HUD

**Settings → View → Interface & text size** has a 80–110% slider in 5-point increments, with 100% as the original size. The percentage updates as you drag and the layout and saved preference update on release. The world renderer and individual HUD positions are unchanged.

**Settings → Controls → Arrange desktop HUD** works on desktop and while a controller is connected. Drag an item with the mouse, use Tab and the arrow keys, or select with the D-pad and move with the left stick. Save with Enter or the confirm button. Esc or Back cancels. Use **Arrange touch controls** to edit pedals and steering without unplugging the controller. Desktop and touch layouts are independent and have separate portrait and landscape saves. The cockpit wheel starts centered unless the profile already specifies a side.

**Settings → Sound → Station name & icon on HUD** expands the station shortcut with its own artwork, name and playback state. It starts expanded on the desktop HUD and compact on touch screens. Tap it to pick music, or swipe to tune. The adjacent FM button mutes or resumes music.

### Body kits

In **Garage → Body**, tap **Stock** to fit the factory front, skirts, arches, rear and wing together. Tap Stock again to restore the previous kit, even after reloading. Paint, vinyl, nitro and driving setup stay unchanged. Choose Street, Touring or Rush to fit a different body kit. All five fitting rows stay open: tap any named part to install it immediately, including the model-specific option at the end of each row. **Wing** can keep or remove the factory spoiler, add a painted lip or fit a GT or twin-deck wing. Changing the other four parts or selecting a package keeps your wing. Drag the car to turn it or use the two turn buttons. Saved looks remain in their own foldout. Settings follow each car, including when you change cars from the lobby. Other drivers see the kit at full vehicle detail in LAN and Global. These changes are cosmetic.

### Vinyl Studio

In **Garage → Vinyl**, preview 24 editable looks in **Sunset**, **Grid**, **Midnight** and **Arcade**. Press **Esc**, the controller back button or **‹** to cancel a layer edit and return to the same library. Press **×** from the library to leave without saving. Choose a look, or build your own design with **+ Sticker** and **+ Text**. Drag on the grid to place a layer and drag the car to inspect it. Use **Both** for matching sides with readable lettering. Choose **Left**, **Right**, **Top**, **Nose** or **Tail** for an individual panel. Tap the percentage readout for fine placement. Use ‹ and › to select a layer, then ↑ and ↓ to change its order.

**Apply** saves this car's layers on your device. On touch devices, the text entry stays at a readable size regardless of interface scale. The editing panel adapts to a smaller visible keyboard area, and native pinch-to-zoom out remains available outside the placement canvas. The top × cancels the draft. Picking a look replaces the draft. Each car has its own design, limited by available browser storage. Drivers in LAN and Global see it on your car, so keep private details out of lettering. For a very complex design, peers receive a compressed copy while the original stays editable.

![Night Rally on a Kaido in Vinyl Studio](docs/vinyl.png)

### Phone feedback

Open **Settings → Controls → Touch → Phone feedback** on a touch device. When the browser supports vibration, use **Test** to preview the motor and **Vibration** to switch it off or back on. The choice is saved on this device. Shifts, boost, kerbs, drift initiation, braking, loose ground, landings and collisions have different short pulses. A connected gamepad takes priority. The browser and OS can block or omit vibration. The phone control uses the standard Vibration API.

The city camera follows weight transfer, returns after braking and takes a brief directional kick from impacts. **Settings → Camera → Camera shake** disables the mount and **Low motion** also suspends it.

### Bluetooth controller

Pair a controller in system settings, then press a button in Highway. The game switches to its desktop HUD. Use the D-pad or left stick to navigate, Cross to select and Circle to go back. These are the standard PlayStation bindings. Equivalent positions work on other controllers.

| During a ride | Control |
|---|---|
| Steer / look around | Left / right stick |
| Accelerate / brake | Cross / L2 |
| Nitro / handbrake | L1 / Square |
| Map / camera | R1 / R2 |
| Recover / rewind | Circle / hold Triangle |
| Previous / next station | D-pad Left / Right |
| Horn / quick chat on regular roads | D-pad Up / Down |
| Restart the current mountain pass | D-pad Down |
| Rear view / focus HUD | Hold L3 / R3 |
| Gas lock / pause | Share / Options |

Garage uses L1/L2 for the previous car, R1/R2 for the next and Square for engine revs. In **Settings → Controls → Gamepad**, use **Controller feel** for the steering dead zone, motor strength and a test pulse. The right stick toggle and its dead zone are in **Settings → Camera**. Browser and controller support determines whether two motors, one motor or no rumble are available. Motor effects use throttle load, shifts, drifting, kerbs, impacts and landings. **Gamepad bindings** lets you remap driving actions or restore these defaults.

Hold the on-screen **◀◀** button, **Triangle** or **Q** to rewind up to ten seconds in free rides. Release to drive from that point. A shared world keeps its own time and other drivers see a ghost during rewind. Competitive runs, lessons, recorded ghost challenges and synchronized Tandem do not support rewinding. Changing spots or handling clears the history. Rewind cancels the current city challenge and never restores spent nitro.

Drag across the upper view on touch, drag the road with either mouse button, move the right stick or use **J/L** to turn and **I/K** to tilt. **B** centers the view. Chase views can orbit freely at low speed. From about 43 to 97 km/h the range blends to an 84° glance either side. You can still pan while the rear view is active. The cockpit and bonnet keep a forward seat. **Settings → Camera** has separate drag and stick speeds plus **Auto-return**, on by default with a 0.4 second delay adjustable from 0 to 5 seconds.

Press **C**, **R2** or the camera button to cycle through Chase, Close chase, Bonnet, Cockpit and **Driver**. You can also pick a view directly in **Settings → Camera**. Replay adds orbit and tracking shots.

**Driver** puts you behind a three-dimensional wheel. The left dial shows engine speed and gear, the center shows km/h, and the right dial tracks nitro. The driver's gaze follows the direction of travel partway through a slide. Acceleration, braking and landings move the eye point. **Low motion** keeps a fixed seat and field of view. **Wheel position** shifts both the view and the steering column. Hold rear view to look behind you without the dashboard.

**Cockpit** still offers Classic, Emerald and 3D interior under **Settings → Camera → Cockpit dashboard**. Both in-car views support steering on the wheel. The prototype vehicles keep an unobstructed forward view.

Open the city map and choose **Cinder Spine**, **Orchid Wash** or **Siren Dunes**. Drive north through every pair of pennants in order. A clean gate adds 14% nitro, or 26% in the air. Try starting around 90–110 km/h. Ease off before a steep crest so the next bend is still within reach.

In the city, select **Helios Plaza → Rush Hour** to join the east boulevard. Cars and trucks travel in both directions. Close, clean passes above 58 km/h build a 6.5-second combo and restore 14–26% nitro. Driving through traffic breaks the combo and scatters debris without stopping your car. The Pulse Run and stunt approaches have their own clear lanes. LAN and Global city sessions use the host clock for traffic. Refresh every device before pairing.

If a controller starts the game before the browser allows audio, tap **Tap to enable sound** once to resume the engine and radio. The current drive stays open.

**Map → Passes** offers a clue for each hidden entrance. Drive into the approach to uncover its name and waypoint. Use **Guide** for directions or **Summit ↓** to arrive behind the downhill start line. **Retry**, **R** or **D-pad Down** starts over in the same direction. **Recover** straightens the car in place and keeps the timer and score running. The slip gauge stays on during mountain runs and follows your **Drift score** setting again back in town. The **Lobby** profile shows your Reflex R collection, places visited and passes discovered. All eleven roads are two-way within Solo, LAN and Global city sessions on the same build. You can turn around before reaching the summit. With city challenges on, finish a round trip from the street to the top and back to mark that pass complete. **Drivers → Join** places you near a friend on the same road. See [city routes](docs/CITY.md#routes-from-the-city).

Glassline now has the Pearl Gates and an animated sky shuttle. Around Helios Plaza, look for the inlaid fountains and lanterns. The garage also has two original bodies. **Aurelia** is a bronze-trimmed V8 grand tourer. **Ione** is a turbine-assisted AWD concept with a split tail. Both have their own measured setup and engine sound.

The garage includes 33 road cars. Ten of them are Solstice, Mistral, Nocturne, Xiphos, Sable, Koi, Caldera, Alcyon, Cassette and Seraph. They share five engine families and use individual mass, gearing, torque and grip settings. Garage figures come from the dry Sport simulation.

The city map now offers a short **Daily sprint** across existing gates. It rotates at 00:00 UTC, starts timing at the first gate, and keeps your best time on this device. **Join meet** at Sunset Club, Marble Arcade, Orchid Garden, Lantern Terrace or Violet Vigil. Park under the lights to mark the spot as visited, or join the same stop with friends in a city room.

**Garage → Finish → Nitro look** changes the exhaust and trail on the current car. Keep Stock or pick a custom color and a bubble, butterfly, heart or star trail. These choices do not change boost power and are not sent to multiplayer drivers. Changing a choice is silent; **Preview nitro** plays one short burst using your sound settings.

### Radio and built-in soundtracks

The radio offers 23 existing live stations, three curated **CC0 playlists**
([track credits and source links](docs/RADIO-CREDITS.md)), and two original bundled
drift stations, **Future Synth** and **Drift Phonk** (four original instrumental tracks).
The latter work offline alongside the original **Classic** and **Afterglow** soundtracks. The curated playlists
stream artist recordings in a fixed order and repeat; they are not live broadcasts. A remembered station
that was retired is migrated to Chillsynth, with the user's mute, volume
and station-memory choice preserved.

New players start with Chillsynth. **Settings → Sound** offers 23 stations from [Nightride FM](https://nightride.fm/), [Nightwave Plaza](https://plaza.one/) and [FluxFM](https://www.fluxfm.de/). Swipe left or right on either note to cycle through the stations and your selected local track. On a gamepad, use D-pad Left and Right. Tap the music button to mute or resume music. Hide the floating note with **Radio swipe shortcut** or move it in **Settings → Controls → Move driving controls**. The **Music** slider controls both soundtrack and stream volume.

Use the sunset Radio button between Free Roam and the network selector to open the same full receiver as during a drive. Choose a station, change volume, mute/play, or step backwards/forwards with the same keyboard bindings as driving. Tap the floating note during a drive to reopen it. Swipe the same note to tune one station at a time. Each launch selects Chillsynth unless **Sound → Remember last radio station** is enabled, and clears a session music mute. The master mute and saved Music fader still apply. Station changes last for the current session. Live radio requests playback at launch and keeps playing across menus and pauses. If the browser requires a gesture, the first normal tap or key press unlocks the mixer. On iOS the player can buffer the opening second for up to eight seconds while waiting for permission. Hiding the app releases the stream by default. Turn on **Sound → Keep music in background** to continue radio or the built-in soundtrack when switching tabs or apps. Driving pauses and engine effects stop. The choice persists locally. A hidden radio stream uses data. Leaving the page stops playback, and the browser or OS can also suspend background audio. When a station is unavailable, the built-in Classic soundtrack plays in the main menu and during the drive.

The station picker has a **Music** slider from 0 to 200% for quick adjustments during a drive. It shares the setting with **Settings → Sound** and leaves effects levels independent.

With touch buttons, hold Gas and slide the same finger to Brake, E-brake or Nitro, then back to Gas. Nitro also applies throttle while held.
