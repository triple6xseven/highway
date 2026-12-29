# Native road-vehicle SFX lane

This is vehicle sound only. No game score, licensed recording, station, song,
music-signalling melody, capture, network service, or new application is included.

## Sole owner integration

Six production Swift files:

- `VehicleVoice.swift`, `VehicleVoice.generated.swift`: 33 original IDs,
  per-car voice/catalog and crank-cycle coefficient recurrence (no waveform
  loaded from a recording). Flight/test-ride voices are deliberately excluded.
- `VehicleRoadAudio.swift`: source road tyre/contact/burnout/trail wind/nitro
  and water filtering; original 300 ms landing impulse, timing/strength/gain.
- `VehicleAudioSession.swift`: source-exact engine control frames, bounded
  transient designs, landing/kerb/water/ignition edge gates, crash sound,
  typed mix/session lease.
- `VehicleAudioDSP.swift`: immutable one-time mip-table bank; stateful
  single-thread renderer with fixed voices, no per-render collection building.
- `VehicleAudioSource.swift`: existing AVAudioEngine integration, nonblocking
  render mailbox and immediate independent output mute.

No other production dependency or generated binary is needed. The game owner
should create one `VehicleWaveBank()` during resource preparation (not at
each race/garage change), and attach `NativeVehicleAudioSource(engine: engine,
output: existingMixer, waveBank: bank)` to its ONE engine on the MainActor.
Prepare, configure and activate AVAudioSession and start the engine through
that owner, not through this module. The module does not claim authority over
that session or music/microphone. Call `begin(variant:)` on actual admitted
vehicle selection to obtain a new ticket, then `submit(_:t:rain:water:mix:ticket:)`
with finite, monotonically increasing current telemetry and time in seconds.
Do not feed replay/peer or old-session events to the local driver. Call
`crash(force:ticket:)` for that scene's verified fresh collision. `stop()`
mutes the mixer before retiring the ticket, clears pending events; background,
audio interruption and engine configuration-change observers also stop.
Foreground/resume does NOT automatically reopen the gate. Explicitly begin a
new lease with the correct vehicle and current telemetry. Call `disconnect()`
before replacing/removing the scene/audio owner (only our attached nodes
are detached, not the shared engine). Do not use ownership destruction or an
invisible/preview selection as permission to begin playback.

The single pinned bank has 540,672 Float32 samples (2,162,688 bytes) for 33
vehicles × 2 paths × 8 mip widths × 1024 samples, plus 19,200 bytes
landing impulse. Fixed instanced voices reuse one noise stream, phase and IIR
state, smoothed control parameters and two bounded landing players. The
audio callback only attempts a lock at buffer entry; if contended, it keeps
the previous controls without waiting. The producer coalesces pending
events within each family, never allocates one graph or voice per frame.
It cannot replay stale events after an ownership change. Rapid same-family
overlap is bounded/last-wins (deliberate approximation, not identical
WebAudio automation scheduling).

Preserves source harmonics, control target formulas, dB/knee laws, phase
and attack/sweep/decay concepts. The browser's periodic-wave normalization,
anti-aliasing, random noise, WebAudio Biquad implementation and audio
mixing/lifecycle are **not sample-exact** here; the native wavetable filter,
seeded shared noise, block-updated IIR, and envelope renderer implement a
bounded alternative. No inference of physical-iPhone battery, loudness,
thermals, audio route or listener preference. No horn/debris material
one-shots, airborne prototypes, music, radio, thunder, or neutral engine
crank audition clock are ported in this stage. Drive owner can inject
explicit neutral telemetry via driving:false, never auto-start it.

## Checks

From repo root:
```
bash native/ios/solo/vehicle-audio/verify.sh --host
bash native/ios/solo/vehicle-audio/verify.sh --apple
```

The first executes actual original procedural SFX functions/target automation
and checks regenerated voice data, Swift 33-car wave coefficients, engine
controls, road/tyre/wind/nitro targets, landing impulse and event timing.
The road oracle directly executes the isolated vehicle-only block of
the original Audio.tick; it does not import/evaluate the music score.
Separate Swift DSP renders each voice into memory and checks finite,
bounded, distinct sound, zero stop output, stale lease and invalid sample.
The Apple gate compiles genuine iPhoneOS arm64 AVFoundation Swift and
also runs the actual AVAudioEngine source node through macOS manual offline
rendering, checking audible ZXC/Kaido and exact silence after stop.
`--sdk` only compiles the arm64 Apple object. Neither offline host render
nor Apple compilation constitutes a physical iPhone test.
