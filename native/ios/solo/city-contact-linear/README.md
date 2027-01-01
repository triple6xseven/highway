# Diffuse-only linear contact receiver candidate

Private original source-based candidate, no live renderer/IPA/product change.
This is the follow-up to actual Apple offscreen run 53061967096, artifact
18371085995 (outer SHA-256
68487687c42ae0b2778ef5015488ec7bb5aab32a11345cff5ff48ad7727ecd6e).

## Why revise, without relaxing the gate

Actual 9×144 sampled scenes, 1,616,056 local shadow pixel changes over 137
frames / 8 owners, stable repeat local darkening, zero bright changes,
depth/geometry/alpha exact. Original baseline A/A differed at 23 pixels;
disabled candidate O differed 42 pixels (31 novel); ten enabled candidate
outside novel values; these prevented strict whole-image qualification.
Only five frames contain those unrelated rare changes: 0/2/9270/9360/9450.

The independent artifact audit matched all 42 retained A1/O1/E1 PNGs,
decoded back to raw BGRA, against the actual frame SHA-256 receipts.
Across the 14 visual pairs, AO unchanged everywhere except one tick0
pixel at a far curb's one-pixel edge; enabled contact altered exactly
the locally counted pixels, alpha unchanged and no brighten. The effect
makes the car feel less floating and leaves its tail-light glow, but the
old shader multiplied the entire authored display-referred color after
all lane/neon/ink/biome terms had been composed. This visibly clips the
white/cyan inlay under the nearest car. Actual examples:

- tick720 at (600,407): original RGB 253/255/255 → 150/211/253
- tick1908 at (420,418): 214/255/255 → 142/146/180
- tick3960 at (594,400): 87/254/255 → 55/146/172
- tick5873 at (503,406): 175/255/255 → 104/146/178

These are actual Metal PNG pixels verified against the raw receipt, not a
simulated image. The test does not qualify performance (prior p95/p99
baseline GPU spread 10.46/25.42 ms, CPU spread 12.19/29.43 ms).

## Candidate

Use the EXACT original source shader (efa0ee4…); only the receiver changes.
On a grounded physical terrain support, use existing immutable 32-byte
contact envelope and apply positive diffuse attenuation in **linear light**:
original sRGB EOTF → scalar visibility → exact inverse EOTF, before the
original authored luminous additions are composed. Outside influence or
disabled returns exact input bit pattern. Negative authored intermediate
components stay untouched (no brighten). Airborne: disabled explicitly,
even if altitude gap is near zero. Non-terrain and original unsupported
support: disabled. Existing submerged finish conservatively excluded.
Transparent, glass, sky, car, and air shaders not touched.

13 exact insertion points in original stone, soil, curb, slab, gutter,
landscape bed, mineral, asphalt aggregate, dirt path, cinder, washed gravel,
sand and court pavement base. All original neon, mirror, road white/yellow/
cyan trim and lane-marking expressions, fog, lamps, texture reads, derivative
calls, blending and shaders remain byte-for-byte unchanged. In reversing
these 13 hooks, plus candidate helper/uniform declaration, the generator
reconstructs the exact original MSL bytes. No new GPU texture, pass, geometry,
per-frame allocation, or shadow raycast. Do not claim that final saturated
emissive+ambient composite pixels are identical: only the authored luminous
terms are left exactly intact; the background diffuse contribution changes.

Default product remains original shader and owner, unaffected. A paired
candidate-off lane with identical disabled input should still be
checked on actual hardware; host arithmetic identity is not evidence that
Metal compiler code generation outside the receiver is entirely identical.

## Run

    SWIFTC=/tmp/hwy-swift-bin/swiftc ./check-host.sh \
      /tmp/highway-ashley/native/ios/nextgen/city-contact \
      /tmp/hwy-city-light-quality/legacy.metal \
      /tmp/hwy-swap/build51-candidate/CityTerrainContextMetal.swift

Actual native Swift host **PASS**: 924,044 scalar cases, maximum linear
component residual 4.77e-7, 25 ambient/emission compositing cases, exact
disabled bit identity, all air cases refused and original spatial radius
maintained. MSL source reconstruction exact. Native Apple shader/compiler/
GPU runtime not run here. Generated source hashes:

- Candidate MSL 996093d2f2b0526b7c1871c79ad295884181aa1b737270c18839dccd10848a6f
- Candidate Swift owner 1601e49582c31c9fb6cdcd870374a8cf9cea08a06e364a32d69ba87cabfb332c
- New standalone CPU receiver d17b507362e3fa1a85c53f171696b69332440ce38e14fdd1c447133ea0aff70d

## Next test (after baseline facade repeatability investigation)

Do not spend another nine-lane whole-scene run before targeted existing
facade instability is understood. Focus exact prior problematic ticks
0/2/9270/9360/9450 and visually strongest curb ticks 720/1908/3960/5873.
Use authenticated original A/A, actual candidate-off O/O and enabled E/E,
current actual source receipts, same depth/alpha and local receiver geometry.
Compare actual cropped emissive/ambient pixels to the previous verified
full scene, preserving explicit emissive contributions. Keep strict outside
color gate, no approximate parity waiver and no performance claims from
small diagnostic samples. Only after stabilized baseline and targeted
receiver evidence, run full route and physical iPhone test.
