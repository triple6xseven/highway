# Curated radio: track credits

These three finite playlists stream the original CC0-dedicated artist recordings from Free Music Archive, one selected playlist at a time. No tracks in these CC0 playlists are bundled, no generated replacements are used, and the player does not represent a playlist as a live broadcast. The credits below identify each recording at its source. CC0 1.0 text: [Creative Commons Zero](https://creativecommons.org/publicdomain/zero/1.0/). Playback requires an internet connection; the built-in Classic and Afterglow soundtracks remain available offline.

The 23 existing live stations remain separate from this curated catalogue. The two bundled original playlists are documented separately below.

## Sunset Sessions

| Recording | Artist | Licence |
| --- | --- | --- |
| [Street Lights Passing By](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/street-lights-passing-by/) | HoliznaCC0 | CC0-1.0 |
| [Faded](https://freemusicarchive.org/music/alex-keston/single/faded-2/) | Alex Keston | CC0-1.0 |
| [We used To Dance](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/we-used-to-dance/) | HoliznaCC0 | CC0-1.0 |
| [Once more with you](https://freemusicarchive.org/music/Loyalty_Freak_Music/MINIMAL_AMBIENT_BOUNCE/Loyalty_Freak_Music_-_MINIMAL_AMBIENT_BOUNCE_-_01_Once_more_with_you/) | Loyalty Freak Music | CC0-1.0 |

## Midnight City

| Recording | Artist | Licence |
| --- | --- | --- |
| [Night Life](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/night-life/) | HoliznaCC0 | CC0-1.0 |
| [Machines With Feelings](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/machines-with-feelings/) | HoliznaCC0 | CC0-1.0 |
| [New Gods](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/new-gods/) | HoliznaCC0 | CC0-1.0 |
| [All The Fight Left](https://freemusicarchive.org/music/holiznacc0/waves-of-nostalgia-2/all-the-fight-left/) | HoliznaCC0 | CC0-1.0 |

## Club Drift

| Recording | Artist | Licence |
| --- | --- | --- |
| [Electro Phoenix](https://freemusicarchive.org/music/play-house/single/electro-phoenix/) | Play House | CC0-1.0 |
| [After Party](https://freemusicarchive.org/music/Loyalty_Freak_Music/ROBOT_DANCE_/Loyalty_Freak_Music_-_ROBOT_DANCE__-_03_After_Party/) | Loyalty Freak Music | CC0-1.0 |
| [High Technologic Beat Explosion](https://freemusicarchive.org/music/Loyalty_Freak_Music/ROBOT_DANCE_/Loyalty_Freak_Music_-_ROBOT_DANCE__-_02_High_Technologic_Beat_Explosion/) | Loyalty Freak Music | CC0-1.0 |

## Bundled original drift stations

These two finite playlists contain newly composed instrumental masters for Highway Afterglow. They are **not** broadcasts, CC0 artist recordings, or additional external streams. No external recording, identifiable existing melody, vocal sample, third-party music model, or downloaded music asset was used. All musical parts and synthesized percussion were authored in `scripts/radio/render-drift.py`; that optional offline producer renders the arrangement to stereo PCM and exports MPEG-1 Layer III (44.1 kHz, stereo, 96 kb/s) with FFmpeg/libmp3lame. No extra synthesizer dependency runs inside the game. Project audio is covered by the repository's existing licence to the extent applicable.

| Station | Original track | BPM | Decoded duration | Bytes |
| --- | --- | ---: | ---: | ---: |
| Future Synth | Ion Oversteer | 134 | 72.10 s | 865,176 |
| Future Synth | Vector Bloom | 144 | 67.13 s | 805,616 |
| Drift Phonk | Carbon Sideslip | 158 | 61.23 s | 734,772 |
| Drift Phonk | Blacktop Arc | 166 | 58.28 s | 699,350 |

Total 3,104,914 bytes (~2.96 MiB), about 4 min 19 s of distinct music. The four mastered tracks have approximately −16.1 LUFS integrated loudness; verified true peak is below −2 dBFS. The finite receiver plays one station at a time and retains the existing shared mixer, Music fader, mute, background and track-boundary lifecycle. Local URLs resolve against the installed application's document base, not the decoder worker's location. They can play without internet from the complete installed/offline bundle; no external provider metadata is queried. The existing live, CC0 and built-in soundtracks are unchanged.

`node tests/radio-original-assets.mjs --dist` verifies the exact original bytes, release manifest and complete shipping WASM decode/wrap at 44.1 and 48 kHz. `tests/radio-curated-ui.mjs` additionally checks the real local desktop media and iOS PCM receiver path, muted tuning, disconnected state and retune ownership without fetching third-party music. Browser iPhone UA and Linux decoding do not replace a real iPhone playback test.
