# Multiplayer guide · Highway Afterglow

[Play Highway](https://triple6xseven.github.io/highway/) · [All controls](../README.md#controls) · [Verification](#verification)

Use the same build on every device. For an installed PWA, open it online, let the update download, close every Highway window and reopen. Keep the game in front while connecting and driving. Use separate browser profiles for different drivers.

## Choose a connection

| Method in Online | Drivers, including host | What you need |
| --- | --- | --- |
| **Wi-Fi LAN** | 2–4 in Highway and 3D City, 2 in a duel | Shared Wi-Fi, internet discovery and WebRTC or the Highway bridge. |
| **Global online** | Same as LAN | Internet and the public Highway bridge. Choose Global on the title screen before opening Online. |
| **Short code** | 2 | Internet for setup and a working direct connection. Useful when the room list is empty. |
| **Hotspot QR** | 2 | A local connection between the phones. Cache the game ahead of time to play offline. |
| **Ghost · 1 km** | 1 | A local replay or a first attempt. You can run it outside a live room. |

### Open rides

Choose **Solo**, **LAN** or **Global online** on the title screen. New profiles start on LAN. Each device remembers its selection. Solo disables automatic title-screen networking. Opening Online explicitly still allows pairing. In LAN or Global, tap Highway, Chertogi Goroda, Downhill or **Events → Free Drift** to start a ride immediately. One compatible guest can tap **Ride** without a Ready check or a second approval.

**Two routers or different networks.** On the same internet connection start with LAN Auto. The game tries a local route, then a mapped WebRTC path or the encrypted bridge. If you see different room lists, open **Online → Use a shared group** on both devices, enter the same unique 3–16 letters or digits and tap **Use group**. The name bypasses gateway detection and works even when a VPN or carrier changes the apparent network. Use **Auto** to reset LAN or **Public** to return to the worldwide list. Each mode saves its group separately.

**Privacy.** Anyone with the group name can discover matching rooms. Avoid passwords or personal details. Use manual admission to check names. Global uses WebSockets without exchanging WebRTC candidates with strangers. Internet availability, the bridge quota and the network's WebSocket policy can affect access.

**Last visits.** In Global, open your driver badge in the main menu or **Profile** in Online. **Last visits** lists the most recent Global menu connection for up to 24 installations in this group over seven days. The clock uses local time. Reconnecting can update the time. This list is separate from the live online count. Switch **Show my visits** off to remove your nickname from the current group on the next successful menu connection and stop future sharing. A nickname in the default Global group is visible to anyone. Solo and LAN skip this feature.

**Latency.** In an open ride, the signal meter shares the LAN or Global button. With no guest, Ping Hub measures the actual WebSocket heartbeat to the directory. A missing directory or a first packet still in flight leaves a dash. No simulated estimate is shown. On pairing, a three-second echo between players replaces the server reading. The target becomes Host or Peer. A host with several guests sees the highest sample marked Max. Colour changes above 85 and 175 ms. The number includes browser event handling. Short interruptions show an ellipsis. Inspect `highwayReport().pingTarget` and `networkPath` for details.

For a custom open ride, go to **Online → Rules**, select the format and tap **Open … now**. For manual admission or groups of up to four, choose **Create LAN** or **Create room**. Edit your nickname in the first field. Tap the car beside it to change the hero and garage setup.

If discovery fails before a guest connects, the host continues solo on the same road, preserving the previous offline checkpoint. The host keeps driving while the app advertises a vacant seat. Joining drivers receive the course seed, rules, time and a bounded host pose. Free Roam places a guest behind the host with temporary protection, excluding the starting offset from travel. Free Drift has no lap limit. These rides leave solo saves and MMR untouched. The host can change shared handling during a pause. Free Roam also offers Personal handling. Open rides keep no paired distance record. They exchange a local driver ID and paired stats but skip automatic ghost exchange until a normal pairing.

**LAN · Open** or **Global · Open** opens a collapsible panel. **Lobby** ends the solo advertisement and returns to room setup. Once joined, **LAN · 2** opens the friend controls and challenges. A guest can tap **Leave ride** to release the seat while the host stays on the road. Choosing **Lobby** together retains the connection and lets the host change rules. **Ghost pause** affects only the driver who opens the menu. Free rides hold the car in place while the host clock, visitors, weather and traffic continue. If an open host has no guest yet, pausing hides the empty seat until the host resumes. In a connected room, the other players see a translucent car and a Paused label. Contact, drafting and catch-up targets exclude paused drivers. Returning gives 1.25 seconds of driver contact protection. Only AI vehicles already overlapping the car are cleared for that pass.

A competitive driver in the menu brakes under normal simulation rules. The clock keeps running, the world can still cause damage and a result can arrive while the menu is up. Downhill and Tandem send a reserved brake command through the same bounded input queue, suppressing formation points for those exact ticks. Backgrounding can suspend the browser completely and still cause a disconnect. Leaving a room and selecting **Lobby** are separate from pausing.

Pause protocol 1 is advertised in the profile. A session-scoped, increasing message sequence identifies each change. The host derives seat numbers from the connection and only relays the admitted seat's status. Devices with the old group-pause protocol must refresh before starting together.

- Tap **+ Add friend** and accept on the second device. A verified friend can send a short message over the session link. The last 24 messages stay in memory during the ride. Messages are limited to 120 characters, one per 800 ms. Reconnecting checks possession of the saved friendship key.
- Offer **1 km**, **3 km** or **Drift**. The other player has 30 seconds to accept. The host then prepares the agreed format. Review the rules, tap **Ready** on the guest device, and start the duel on the host. A declined or expired offer leaves the ride running.
- Anyone who can reach the open room can take the vacant seat. A local nickname is not a verified identity. Use the manual room when you want to check the joining player first.

### Shared appearance

Profiles may include an integer sRGB color from 0 to 16777215 and an eight-glyph plate. A single plate is saved for the driver's garage on this device. Existing per-car tags migrate from the selected car, falling back to the first non-empty tag in collection order. Clearing it deliberately restores HIGHWAY across the fleet. A palette index remains for older clients. Selections travel with the lobby profile, outside the motion stream. Nearby cars have separate paint and glyph uniforms even on the same body mesh. The distant Highway proxy keeps the finish. The readable plate returns with the detailed model.

### Downhill

Open **Downhill → Online** or select **Downhill** in a two-driver lobby. **Touge** reverses the course. Tap **Run** to switch between endless Practice and a timed Duel. A participant can also offer a Downhill duel in an open ride.

Drivers start side by side. Wheel-to-wheel contact can change the racing line. Each uses stock Sport. Each guardrail hit adds two seconds. Both clients simulate the opponent's commands on the same road, including the penalty. The lower corrected time wins. If neither driver finishes in six minutes, distance breaks the tie and MMR stays unchanged. As with other LAN results, ratings rely on honest clients.

### Tandem

Choose **Tandem** with a single partner. The host can tap **Touge** to reverse the route, **Lead** to switch roles or **Run** to change from Practice to Challenge. A change clears Ready. Both cars use the selected stock handling (Sport or Pro). Contact interrupts formation credit. Your model and paint carry over.

- Start together. Keep the leader 5–24 m ahead in Practice or 5–16 m in Challenge. Aim for 7.5 m. The pink diamond under your white angle needle shows the other driver’s slip.
- Both cars must sustain a clean slide above 36 km/h. Match speed, lateral position, heading and angle. The guide turns mint in formation. A linked switch within 0.55 s in Practice or 0.35 s in Challenge adds 160 points.
- Practice repeats the course. Challenge ends when both cars finish or reach six minutes. Both drivers need to finish for a local team record. Return to the lobby to swap roles. Tandem does not change MMR.

Each device simulates both cars at 120 Hz from the same quantized commands. [Tandem](../src/tandem.js) compares matching ticks independently of the visible remote car’s smoothing. A bounded three-second queue waits for a slow partner before overwriting unmatched input. Each side acknowledges the final commands before leaving the race. Results are local and rely on honest devices. A modified client could send synthetic inputs. An independent verifier could replay both input streams with the same rules, profiles and route version.

### Wi-Fi LAN with approval

1. Open **Online → Wi-Fi LAN**. Pick a nickname of up to 14 characters, a hero and a garage setup. Players see your name, badge, model, paint, rims and stripes.
2. The host chooses the game format and world, then taps **Create LAN**. Choose **Free Roam** to admit more than one guest. The card shows seats in use, including the host, plus traffic and contact status.
3. Each guest taps the host’s room. The host accepts or declines **one request at a time**. Check the nickname before admitting anyone. A pending request expires after 30 seconds. If another guest is joining, refresh and try again after approval.
4. When everyone is in, guests tap **Ready**. A lit button means at least one guest is ready. The host waits for **1/1**, **2/2** or **3/3**, then taps **Start ride** or **Start duel**. A guest can tap **Unready** before the start. Reconfirm after changes to the rules or guest list.

The browser checks up to three LAN slots or twelve Global slots per group every eight seconds. Tap the circular arrow to retry immediately. An idle search or a manual room with no accepted guests expires after three minutes. Refresh a paused search or create a fresh room. Admissions close at the start of a ride. Return to the lobby to admit more drivers. Competitive modes are available when only one guest remains.

### Short code

Choose **Short code** on both devices. Enter a shared code such as **ZXC** or leave the host field blank to generate five characters. The host taps **Create room** and the guest enters the code and taps **Join room**. Codes accept 3–8 English letters or digits and ignore case. An unclaimed code expires after three minutes. Share it privately. The first guest connects without a separate approval step. Leave if you see an unexpected name.

### Hotspot QR

1. Connect the phones to the same Wi-Fi or personal hotspot. Open **Online → Hotspot QR**. This method opens by default if the browser reports that it is offline.
2. The host taps **Create room**. The guest taps **Join room → Scan QR** and scans the host’s screen.
3. The host taps **Read reply → Scan QR** and scans the guest’s reply. Keep the original room open until connected.

Use **Photo** to read a screenshot. For text, use **Copy** on one device, paste on the other and tap **Use code**. The guest reads the `HW1O.` offer. The host reads the matching `HW1A.` answer. Paste these in Hotspot QR. The reader accepts line breaks, doubled tildes and escaped separators. Codes contain connection details and expire. Share them only with the intended driver. Camera frames are processed locally.

## Friends and nearby players

A green **online** count shows other reachable game sessions in the foreground on the main menu or in unpaired Wi-Fi LAN screens. It excludes your own session. Other tabs can count separately. The number can fall when a driver connects to a room, starts solo play or locks the phone. It covers up to eight nearby links. Global counts active directory viewers, hosts and admitted guests in the selected scope. The driving limit is four.

- **Make friends.** Pair in a two-driver lobby. Tap **+ Add friend** and ask the other driver to tap **Accept friend**. Both profiles save the relationship. Each list holds up to 64 friends.
- **Invite.** Open **Online → Wi-Fi LAN** on both devices. Choose the rules before tapping **Invite** beside an available friend. This opens a room. Your friend taps **Accept invite** within a minute, then you approve the join request. An invite helps locate the room. Other nearby drivers can still request admission.
- **Remove.** Tap **×** beside the friend, then **Remove?** to confirm locally. This leaves saved records and replays intact.

For mutual friend requests and ghost exchange, pair directly with the intended driver. In a larger lobby the host’s first active guest is the primary partner. Other guests can join the ride and sync their own stats with the host. There is no guest-to-guest friends list exchange, global account, remote invite inbox or background notification service.

## Driving together

### City exploration

Use the district name or **M** in Chertogi Goroda. Moving between starts never stops another player. With the map open your car brakes locally and the other drivers keep moving. Numbered pins identify connected cars. A white triangle marks your car and heading. Nearby drivers also appear with a relative direction and distance in the HUD.

In **Map → Passes**, pick a signed ramp and follow its guide. Each driver can climb or descend independently. Players can stay in the city, drive on separate passes or meet on the same mountain. **Drivers** shows a travelling friend's actual route. **Join** is an explicit safe regroup. The host can also use **Bring** with eligible crew members. Entering a ramp never moves anyone else.

The 22 signal junctions derive their light phase from the shared traffic clock. All 288 cars follow the same timetable on the four busy avenues. A knockdown uses the existing street event channel and join snapshot. A broken head goes dark until the pole returns, while the underlying schedule keeps running. There is no per-light or per-car network update.

City protocol `cg4-a35` keeps the mountain pose fields from earlier revisions, but rooms require matching City world geometry, including the current mountain approaches, City prop contact, and the fixed supports of City meet gates, Helios plaza sculptures, scenic arrival landmarks, and breakaway rail ends. It carries two additional integers only on the mountain, the route number and millimetres from its street entrance. Receivers validate the station and body position against that road. The shared approach connects to street drivers, while separate valleys cannot collide or render each other's cars. Going through a tunnel keeps the same room, simulation clock, position and velocity. Update all clients together. Older group-leg commands are no longer used.

City records include the vehicle model used at the finish. Changing cars leaves previous results intact. Global keeps personal bests per nickname, while the local board shows the latest attempt. Older results can have no model. City records travel over the same LAN session. The receiver derives each name from its admitted peer. The host checks the category, version, sequence, rate and possible score range, then relays accepted events. The results are unverified social scores. No city result changes MMR. The local **Challenges** switch hides gates, pauses judging and stops new record writes on that device. A host with the switch off still forwards valid results between guests. See [city stops and scoring](CITY.md).

### Free Roam

Start at rest across the four illuminated bays of Midnight Car Meet. Traffic uses the outer lanes until the service gate. Tap **Meet** before leaving or **Park** at any stop to inspect your car. A driver stopped within 12 m along the road appears in the car selector. Tap **Group** for the lineup, **Close** for details or drag to orbit. Tap the camera for a clean JPEG. Sharing depends on the device. Horns reach other drivers within 95 m.

Use **LAN → Highway** to let one driver drop into your meet or send an invitation from Wi-Fi LAN before starting a group. **Roll out** on the host sends a three-second cue. Each driver controls their own throttle. The gold diamond in the roster tracks the furthest driver. Follow 6–32 m back at more than 50 km/h on a similar line and pace for a slipstream bonus. Lift off nitro for a faster refill. There are no extra points for staying in formation.

Two ramps sit 115 m ahead in the central lanes. Every driver can collect the same gold prisms. There is no timer, finish line or hit limit.

| Action | Touch | Keyboard | Effect |
| --- | --- | --- | --- |
| Wait for a friend | Slide down to a stop, then release | Hold S or ↓, then release | Cancels Auto. Everyone else keeps driving. |
| Check behind | Tap the mirror to toggle, or hold for a glance | Hold V, or R outside passes | Shows approaching players and traffic. Switching camera faces forward. |
| Rejoin | Tap **Catch up** | T | Appears when the furthest driver with a fresh position is at least 160 m ahead. |
| Check gaps | Tap the drivers icon or a row | Use the on-screen toggle | Switches the list of distances, gaps and **Parked**, **Rolling** or **Hit** states. |
| Pause | Tap pause | Esc | Keeps the room moving. Choose **Resume** or **Lobby**. |

**Catch up** matches the leader’s speed and places you 15–38 m behind them. The host checks recent positions, traffic and ramps, then reserves a lane for the requesting driver. The guest checks the lane again on arrival. Retry if the gap closes. You get two seconds of protection. Your points and remaining nitro stay intact. The chain and unfinished prism set reset, Auto turns off and the camera faces forward. The road position changes immediately. Skipped metres and passes add nothing to your driving record or score.

**Traffic** is optional. Contact between active drivers is always on. Traffic uses a shared seed and timeline, including ramps, rear views and detours around parked drivers. Network delay can briefly shift a lane change between screens. In Highway and Chertogi the host resolves contact and sends impacts to the affected drivers. A hit costs speed and breaks a chain. A short recovery period limits repeat hits.

Anyone can return the group to the lobby. If one guest leaves during a group ride, the remaining drivers return to the lobby and ready up again. Losing the host or the last guest closes the room. Create a new room to reconnect. Online rides do not replace the solo checkpoint.

### Competitive duels

- **1 km** and **3 km** use finish time. If both cars crash out, distance decides. The host can turn traffic off.
- **Last car** requires traffic. Outdistance the other driver to win.
- **Drift** compares points after both drivers complete one lap of Switchback. Wall hits break a chain.

In highway duels the host selects one or three lives. A hit consumes a heart. Surviving cars flash during two seconds of protection. Bumping another player costs momentum, without consuming a heart.

## Ghost sprint and local rankings

Open **Online → Ghost · 1 km** before joining a room. Tap **Start sprint** to set a time or select an entry and choose **Race ghost** or **Race your best**. The first entry is the current local leader. The clock starts on movement. Every attempt uses the same eight-lane Free Roam course without traffic or Auto. The HUD shows the time and gap. At the finish, **Try again** repeats the attempt and **Lobby** takes you back.

A browser profile keeps its own fastest run and the fastest 24 other drivers, one result per driver. Connecting directly in a two-player lobby automatically shares your personal best, including its recorded route and car appearance. This can happen before a friend request. The game does not forward the rest of the board. Reconnect to exchange improvements. You can challenge saved replays after disconnecting. First place is local to this collection.

## Shared records and MMR

Tap the trophy with your rating in **Online**. Completed duels count towards `max(0, 1000 + 20 × (wins − losses))`. Draws, unfinished duels, Free Roam and ghost runs leave the rating unchanged. Ratings are for friendly competition. There is no central ranking or independent result verification.

Each host–guest pair keeps both drivers’ wins, draws, ride count, metres driven, best Free Roam score, jumps and hits. In a group the host stores a separate history for each guest. Guests see their history with the host. On reconnect, each side shares that pair’s counters and aggregate wins and losses elsewhere for rating display. For each shared counter the larger saved value wins, so reopening a lobby does not add a win or kilometre twice.

Nicknames can change without losing history. Identity comes from a random ID in the browser profile. Clearing site data, switching browsers or opening a new private session can create a different ID. Reconnect using the original profiles to repair a stale copy. If the browser blocks storage, changes can last only for the current session.

## Connection problems

| Symptom | What to try |
| --- | --- |
| No rooms or nearby players | Use the same mode and group, keep both games in front and refresh. If Auto fails under a second router, set a shared group. Global bypasses WebRTC discovery. |
| A room appears but you cannot join | Wait for a pending request to finish. Check that the host is in the lobby with a free seat. For a third or fourth driver, choose **Free Roam** over **Wi-Fi LAN** and update every device. |
| Rooms are unavailable offline | Cache the current build on both phones beforehand. Pair using **Hotspot QR**. |
| QR codes scan but the link fails | Start a fresh exchange. Use Safari on iPhone or Chrome on Android. If the access point isolates clients, try another Wi-Fi network. |
| A friend is offline | Both players should open **Wi-Fi LAN** outside a paired room. Check the browser profiles used to add each other. Pair again if necessary. |
| The catch-up button disappears | Check that you are in a live Free Roam ride, the leader is at least 160 m ahead and their position is still updating. |

## Implementation and compatibility

GitHub Pages serves the build. LAN discovery uses PeerJS Cloud for signalling and a WebSocket directory on the production site. Google STUN helps derive a temporary hash from a public IPv4 address or IPv6 /64 network in Auto. A matching hash helps games find each other. It cannot prove identity or proximity. The game does not save the network key. The game menu can start this lookup before a player opens Online. A named group bypasses gateway discovery.

LAN data channels use Google and Cloudflare STUN for WebRTC. The host listens for both routes. If direct ICE negotiation stalls for about two seconds, the guest can complete the channel via [Highway Link](../bridge/README.md). A new room appearing after a vacant slot gets a fresh direct offer. The first open transport owns the connection. Global uses the bridge from the start. Short codes and Hotspot QR still need direct WebRTC and never use the bridge. No TURN service is required.

The [host](../src/online.js) admits each guest, assigns a seat and waits for every guest to acknowledge the current rules and match before the countdown. The **Physics** button cycles the available stock profiles. Changing a rule resets readiness. A shared mid-drive change requires the host to be in Ghost pause on a free ride and an ordered, host-issued revision with the active session ID. Personal mode uses local preferences without changing other drivers. Competitive matches lock the shared profile until the next lobby. [Crew](../src/crew.js) forwards guest positions through the host using the sender’s assigned seat. Clients run physics at 120 Hz and normally send a car state every 40 ms. The host resolves duel results and optional Free Roam contact. Clients generate traffic locally and adjust timing against the host. A delayed packet can briefly change a remote pose or traffic path.

The game uses several independent version identifiers. These are useful when inspecting cached clients.

| Feature | Identifier |
| --- | --- |
| [LAN discovery](../src/lan.js) and [party](../src/party.js) | `hw-lan-v2`, with `party: 1` for multi-guest support |
| [City room world revision](../src/city/session.js) | `cg4-a32`; rejects earlier City collision geometry without changing saved runs or score tables. |
| [Tandem](../src/tandem.js) | `t1` with the route and physics ruleset versions |
| [Nearby presence](../src/presence.js) | `hw-live-v1` |
| [Short code](../src/quick-link.js) | `hw-afterglow-2` |
| [QR and manual exchange](../src/peer.js) | `highway-v1`, `HW1O.` and `HW1A.` |
| [Friends](../src/friends.js) and [records](../src/records.js) | `highway.afterglow.v1.friends` and `highway.afterglow.v1.duos` |
| [Ghost sprint](../src/ghost.js) | Format 1, seed 314159, up to 480 samples of 9 bytes per replay |

## Verification

Run `npm test` from the project root for deterministic checks. The suite covers traffic continuity, contact, catch-up accounting, presence, party seats, records, ghost packing and replay validation.

For browser tests, follow the [build and preview steps](../README.md#development). Run these commands separately against the preview at `http://127.0.0.1:5183/`. Keep other Highway sessions on the same gateway closed for the exact nearby count in the social test. LAN, short codes and nearby presence use live discovery services.

| Command | Coverage |
| --- | --- |
| `node tests/online.mjs` | Two Chromium profiles exchange QR screenshots and run a duel. |
| `node tests/online.mjs --short` | Pairing through a short code. |
| `node tests/online.mjs --lan` | Discovery, host approval and a duel. |
| `node tests/arcade-online.mjs` | Two-driver parking, live contact, ghost pause and reunion in traffic. |
| `node tests/open-lan.mjs --lap` | Join a moving host, leave, rejoin, make friends, chat, start a duel and pass a full Free Drift lap. |
| `node tests/tandem.mjs` | Two real WebRTC peers with a local signalling fixture. Use `--public` for live discovery. |
| `node tests/crew.mjs --local` | Four drivers, a car meet, countdown, looking back, host and guest catch-up, simultaneous independent pauses and departures. Omit `--local` for live discovery. |
| `node tests/social.mjs` | Friends, invitations, saved ghosts, MMR and restoring a missing result after reload. |

These scripts use desktop Chromium processes. Windows Playwright WebKit lacks WebRTC. On physical phones, check iPhone–Android pairing, QR camera access, a cached offline start, motion steering and sustained frame rates. With four phones, confirm that everyone sees the same parked cars, catch-up moves and roster changes. Test reconnecting with the same profiles after closing a room.

## City and mountain drop-in

The title screen opens a two-seat public ride in LAN or Global mode. Quick Highway and city sessions use Personal handling. A separate lobby can enforce stock handling for everyone. A guest receives a snapshot and joins an already moving car. Downhill shares the pass direction in practice. A scheduled duel still uses input replication and Ready. In the city the joining car starts on a safe surface behind the owner. The owner keeps speed, location and camera. Solo and city practice keep the existing highway save intact.

Contact uses four oriented rectangle axes with a vertical clearance test. Chertogi uses the car mass, closing speed, tangent friction and offset of the hit to change linear and angular velocity. A per-pair impulse interval prevents repeated energy transfer from an old packet. Separation still runs on each physics tick. Ghost pause and brief safe re-entry remain available. On a paired mountain stage both clients apply contact to the same input tick and replay unconfirmed local inputs after a correction. Contact can break a slide but only rail hits add a race time penalty.

The relay keeps ordered encryption. Before encryption, a congested connection skips replaceable snapshots at more than 4 KiB queued or three pending writes. Results and impacts retain priority. A single link can send immediately after 6 ms, while group packets still share a batch. The browser report exposes cumulative sender counters under `transport`. Counts cover this page's connections, and `lastChars` is the latest game message length before encryption.

The standard 3D City lobby supports four drivers with the same seat authority as Free Roam. City poses use a separate version, monotone sequence and travel marker. Moving cars send at most one update every 48 ms. Parked cars drop to about four per second after 1.35 seconds. The host checks a bounded set of numeric fields before forwarding a pose with its channel seat. Clients take the short path around the world seam, predict up to 145 ms including bounded half-RTT compensation and snap only for travel or a large discontinuity. A stale car disappears after 1.7 seconds. A social ride has physical contact, no rating and no trusted distance. A first-use graphics stall can invalidate a timed attempt without pausing all social drivers.

For City downhill practice together, both drivers can discover the same pass, choose **Summit ↓** on their own maps and then drive. This starts two local clocks. **Drivers → Join** is an arrival beside the other driver, not a shared countdown or a time trial start. A congested guest cannot increase the sender's mountain pose cadence: a lost attempt sends the latest pose at the next regular opportunity, not a burst of stale positions. This does not delay street-event or result messages.

The browser fixture `node tests/city-downhill-connected.mjs` uses two profiles and a local Worker. It drives two City passes, checks that both drivers observe each other's motion, and returns both to the same ride without a reload. The fixed-step check `node tests/city-downhill-pose-receipt.mjs` confirms complete traversals produce valid pose packets across all eleven routes without making a network request.

The HUD labels **Ping Server** for the room-server heartbeat while a host drives alone. **Ping Peer** or **Ping Host** measures a round trip to the other player instead; **Ping Max** shows the largest fresh round trip in a larger host room. The host also sees how many drivers went quiet for over six seconds, even if the remaining connections are healthy. That indicator does not pause or disconnect anyone. A dash means no fresh sample, not zero milliseconds. Ride logs use player RTT only (missing or solo server-only samples are empty); earlier logs can include the server heartbeat in the same field. Pause, reconnect and simulation timing are separate.

### Measuring lag without changing the route

Measure three things separately: **time to join** from the room search or invitation, **application RTT** from the matching player heartbeat, and **motion freshness** from the gaps between accepted poses. The oldest queued snapshot is not the next thing a driver needs to see. Send the newest replaceable pose when the route has room; do not make a blocked seat's simulation tick drive the send rate. Starts, finishes, impacts and state transitions need delivery or an explicit retry. The server badge does not stand in for peer RTT, and half of a round trip is only an estimate of one-way delay.

To check a change, run the deterministic network tests and then `node tests/room-rejoin.mjs`, `node tests/room-rejoin.mjs --city-receive-gap`, and `node tests/ping-scope-live.mjs --candidate --peer-max-age=8500`. These browser fixtures use isolated profiles and a local Worker, not public game services. Run `node tests/bench-city-pose-queue.mjs` to compare synthetic pose age with and without a slow seat, then repeat representative scenarios in a real four-seat room. Record the route, seat count, fresh peer RTT and received-pose gap percentiles separately; report missing samples and queue skips instead of replacing them with zero. Only on-device Wi-Fi or mobile tests can establish WAN ping or device frame pacing.

### Free ride conditions

The host sends the weather preset in the same revision as the map and handling rules. A non-clear ride requires matching weather capabilities. A joining driver starts with the ride seed and the host's clock. Highway uses the shared traffic time. City and open drift use a small phase correction from host poses with no correction to the car's distance. Rain visibility is a local graphics option. Custom Highway and city rooms can choose a preset. Other custom match types keep dry competition rules.

City protocol a16 adds shared weather edits. Anyone in the active ride may request four integer percentages, or an empty list for Cycle. The host checks membership, message revision, rate and limits, then stamps the change with the shared traffic clock, seed and starting values. The last revision is included in new admissions. Active hosts repeat the compact update every 4.5 seconds to repair missed packets. Poses do not carry the full mix. Stale weather changes and challenge packets from other weather revisions are ignored. Weather edits never move a car. Unconnected sessions send no weather traffic.

**Global** ranks all handling profiles together for each challenge. **My class** selects Standard (Sport or Pro) or Adrenaline across all weather. The separate Local view stays on the device. Each nickname keeps its best time and best drift independently. The server rolls up earlier forecasts when first reading a handling class. Clients request `group=handling` with `scope=all` and retain the original conditions in the recording header for validation and playback. A city finish can briefly display the public standings when the response arrives before the result closes. No public name or score is inserted by the browser.

After a successful Global mountain finish the sender can notify its current room with a pass number and direction. Ascents and descents use separate boards. Peers invalidate the matching cache and refresh from the Worker only if the pass is visible. No leaderboard polling runs during driving. The host checks membership, pass bounds, direction and a per-source rate limit. No peer can submit a score or specify a URL through this message.

### Street duels

City protocol a21 reserves the three-integer extension `[0, ride, bank]` for Hangar vehicles. Ride IDs 1–3 are separate from car IDs. Bank is in milliradians and interpolates along the shortest arc. Changing vehicle increments the city warp counter. A parked aircraft sends no drift while its map is open. Ground cars still send the base pose. Update every client before riding together.

City protocol a20 introduced Last Light, an opt-in city knockout. Use the same build on all devices. The first request opens the shared grid and fixes the Bots option for that round. The same flag travels with every snapshot. With bots off, the decoded field must match the admitted seat mask exactly. A sole entrant gets a timed three-charge Storm Run. Only explicit Join moves a local car. The room owner simulates AI at 30 Hz, admits seats, checks movement segments and judges gates. Compact heat snapshots are sent to participants at about 5 Hz plus immediate changes. No match worker runs between games. Teleporting, changing region to a mountain or disconnecting retires a driver. The host can still manipulate social outcomes. There are no global rewards.

A Last Light horn starts an immediate knockout when a rival is in range. The race call derives the initiator, challenger and distances from the shared pair, while the labels follow the rendered cars. A gold VS tag takes priority over other drivers and AI. The map shows the surviving field and each eliminated driver's place. The progress panel uses straight-line distance to the gate, so two routes around a block can change the lead. At timeout the closest car wins. Street duels in free drive still require acceptance.

The profile stores results locally in `cityCareer`. One grid entry credits one start. Only first place with no elimination reason counts as a win. Solo Storm Run clears and duels have independent counters. Last Light winners are counted from the room's cumulative duel total, once per local entry. Free-drive duel results are deduplicated by the session's increasing match key. Repeated snapshots and cancelled invites cannot add wins. These results do not affect MMR.

City protocol a17 adds rolling horn invitations. A horn sounds up to 96 m away. The host offers a duel to the closest free car within 24 m, on the same street layer with less than 2.6 m of height difference. An explicit reply or return horn accepts. An unanswered request expires after eight seconds. An accepted race gets 90 seconds to reach the same randomly selected open junction. Each seat can take part in one pair. Other drivers can keep exploring.

The host samples its car and the last accepted remote poses. It tests entry into an 11 m circle along each continuous segment, accounting for the city seam. It gives the other car 185 ms to report a close finish and bounds age correction at 135 ms. The host sends a result to the pair only. A map jump, lane recovery, missing driver, pause, impossible displacement or mountain entry voids the race. Results are friendly, with no global write or MMR impact. Clients still control their own poses. A dishonest peer can falsify a drive.
