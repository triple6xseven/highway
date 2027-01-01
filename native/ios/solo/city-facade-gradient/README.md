# Focused facade rough-gradient diagnostic · no shipped shader changes

Actual prior Apple ABBA (run 53062981578, artifact 18370956478, outer SHA-256
f803bab11adc534abec273402ad4265d6793ac4ebee41836f25ba9d570254313) failed exact
stock color repeatability. Source, draw/depth and actual rough mip hashes were
equal; serial same-packet repeats failed too. This is not a GPU overlap or new
terrain-shadow effect.

Independent raw analysis of the verified artifact: 96 distinct actual changed
pixels at tagged diagnostic ticks, 95 belong to facade kinds 4/5, one unknown.
Full Tag planes A/A identical at all five diagnostic ticks; Light and Ribs
scalar encodings exact across all visible kind5 pixel positions. In contrast,
not just at the original color-difference list, Rough scalar varied in 17 + 15
+ 35 kind5 pixels at 9120/9121/9361 respectively. At each varying point one
lane sampled exactly 124/255=0.48627451062202454, the other sampled values
0.3563..0.6189 (largest absolute difference 0.1326716244). These varying
raw-probe points are near but not identical to the actual color differences;
thus the data supports an implicit-LOD/gradient helper boundary hypothesis,
not proof every original pixel had the same cause. Identical immutable GPU
mips exclude a different uploaded texture. Actual final mip RGBA is now emitted
to distinguish a suspected coarse-tail sample from other rounding.

The narrow actual-Metal hypothesis changes only the two rough samples for
facade kind 4 and 5 (wall/24 and wall/8). Compute position/UV derivatives before
the original per-fragment discard and divergent material flow. Choose the
original normal-dependent wall axis and use explicit gradient2d in those two
samples. Leave original normal formula, texture, mip filter, material math,
geometry/vertex shader, rest of shader and draw order unchanged. Reversing all
three exact source hooks reconstructs original merged shader bytes. The old
library remains authenticated, untouched, and used in the A controls.

Three original source frames only: ticks 9120/9121/9361. One actual Stage and
one queue, full route input replay to tick9361, observe actual camera/source
intervals without unrelated GPU work. Within each one-shot current source
packet closure, capture interleaved old/full-litted and explicit-gradient
full-litted 3+3, old/gradient raw both-kind rough 2+2, and old/candidate Tag.
Total 36 actual GPU frames. Every pass is the real populated City renderer,
with completed GPU command and independent actual color/depth readback before
the next. Compare all actual source identity bits, draw counts, and depth SHA
against the exact prior ABBA A1 receipts, not newly computed approximate source.
No product display or gameplay permit.

Use exact Build50 source test graph as in the actual prior artifact's workflow:
15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de
(314 sources). Test graph adds only a read-only immutable rough texture accessor.
The candidate shader is a separate library, never included in an IPA.

## Run

```sh
PATH=/tmp/hwy-swift-bin:$PATH python3 -B run.py --check-plan \
 /tmp/highway-ashley /tmp/hwy-swap/owner /tmp/hwy-swap/first-frame-fix-v2 \
 /tmp/hwy-swap/scene-assets/registry.json /tmp/hwy-swap/scene-assets/asterion-facades \
 /tmp/hwy-next/damage38.json /tmp/hwy-swap/scene-assets/apple-route.json /tmp/hwy-facade-gradient-out
```
On macOS only, run without --check-plan. The previously authenticated Apple
profile builds its original 95 resources, 13 original shader libraries and five
test-only facade variant libraries. The result directory must not exist before
running. The source fingerprint file was distilled from the verified artifact,
not fabricated; SHA-256 534dd41f69c33326f6c824c6ee530093a36b18e943b73493fb90fa13f98dc82d.

Comparator preserves exact original/candidate repeats, strict original alpha,
depth/geometry, raw sampler bit outputs at visible both material kinds, and
full-lit's actual changed count/maximum RGB LSB per kind and outside every
valid kind marker. Reports exact source fidelity, candidate target-only
stabilization, reproduced original nondeterminism, and bounded image changes.
If candidate full output differs from original because formerly undefined
derivative behavior is defined, that is a **visual change**, not bit-exact
optimization. A diagnostic result is always productQualified=false; no
performance claim or physical iPhone claim. Keep strict full-scene release
gates intact and do not activate any candidate solely on these three frames.

## Local status

Linux plan PASS (95 resources, 18 libraries = 13+5, 210 authenticated offscreen
Swift inputs). Generated Swift lexically parsed. Actual Apple MSL/Swift compile,
Metal runtime, stability and image results not executed here. MSL hashes:

- Gradient 691f223a266695de7e5067918e9b00325f7c0f03c95428a7488add7da8983327
- RoughOriginal 668210fc791dc11f0082c9d5a33a2c75815140585c7c69876a62e8fe5d7739aa
- RoughGradient ffc3e95d510f2eefe8dd16c3d2ebda9ebffaba18cccaed78f5708197ad66fdde
- TagOriginal 6283f66dfb48eba0b71ccd3c02b4020923132efc108e6d0a8c5e273397fd3e2f
- TagGradient 09f9d8c1fee86bfc6fa0552530c4a263a9eda433d993e611fbe8351356e8c880

Private test graph cbc53144774226fa501816c69aff751c5f81a04b170ee888ee7bbb15b78dd8c1.
Generated probe a0192e1798a7a0da6548dc45665a044b979da437ef73dbdc8f232e1a439594c4.
