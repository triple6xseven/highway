# Original western Helios pool — stock opaque Metal material preparation

Only the original authored WEST pool from exact verified pack
`47bbd4a341357cdb8172f6290fef55ca686a29c9` (tree `6be95e6`), City world
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, tile 170, pool index 0. No other
pool, replacement mesh, physical collider, world state, app activation,
appearance or production renderer change. This lane preserves the exact
original authoring data of basin, rim, lamps, caps, mast, rings and shallow
water; original five independent post serials and poolFloor stay with the
existing world/placement contracts.

## Authentic stock shader rather than arbitrary materials

`translate-pool.mjs` invokes the actual pinned web `facadeMaterial` and
`asphalt` from a separate clean source checkout. It captures the actual
stock `INSIDE_FACADE=1` material shader hashes, original DoubleSide, depth
write/test, and **transparent=false, opacity=1**. The shallow water quads
are original **mode 7**, not alpha transparency or a separate blended
water surface. The source really shades them with an animated clock flash
and view rim. Do not invent a transparent pass, diffuse PBR palette, new
wave geometry or generic water blue. Any future genuinely transparent
surface or underwater mode needs a separate actual source qualification.

The authenticated pool contains exactly 36 original neutral quads (mode 0),
78 emissive quads (2), 18 masonry quads (4), 12 shallow-water quads (7). The
new `HeliosPoolMaterial.metal` specializes the actual active stock source
branches for these verified modes only. The original source derivative
facing normal/light, `paint*1.22` emission, `rough` texture's green channel
stone term, shallow water `flash`/`rim`, original solid-face skyline finish,
distance haze/veil and exact Three r187 color-transfer formulas are retained.
No alternate material when a mode is unsupported (pack admission rejects it,
shader discards an unexpected mode). Preserve the real GL derivative axis:
`cross(dfdx(world),-dfdy(world))` accounts for the opposite Metal pixel Y.
The source unnormalized tint byte 4 is **mode**, not alpha; GPU `.uchar4Normalized`
then `round(w*255)` preserves it and normalized RGB reproduces the original
`rgb/255`. `tile` keeps exact original pre-remap corner UV. Model translation
uses authenticated original tile image; `streetUV` remains canonical
source X/Z. Never add the pool root twice.

Source material receipt: actual generated vertex SHA
`94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db`, fragment
`a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7`.
The original deterministic rough texture is **the same original source
field as existing stock City terrain** (SHA
`23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3`), 512×512
RGBA8Unorm **linear data**, repeating/trilinear, 1,048,576 base bytes. It is
not a separate albedo asset or sRGB data texture. `NativeHeliosPoolRoughMetal`
creates one authenticated texture, actual mips, then supplies a borrowed
resource to the geometry owner. No per-draw or per-prop copy; future City
shared residency must supply one common resource rather than duplicate the
existing terrain owner’s private source rough field. The texture is generated
from the original source into disposable qualification data, not committed
as another bulk asset. Stock source storm.y alone does **not** add an effect
to these four facade modes; the original watery flash and storm.z haze
remain responsive. No invented wet coat.

## Bounded actual draw contract

`HeliosPoolDrawPlan` consumes the **caller’s** admitted owner IDs and exact
verified placement. If tile 170 is absent, it returns no draw. No admission,
recovery, world lookup or collision generation. It copies unchanged physical
reference `city.helios-pools.pool-west`, pool0, serials 1242–1246 only as
identity evidence; visual bounds and lamp/ring geometry never become a
collider. Original positions/tint/corner + indices remain immutable CPU/GPU
buffers (6,624 + 1,728 = **8,352 bytes**, 276 vertices, 864 exact source
indices). The draw uses the original 24-byte vertex layout, UInt16 triangle
list in original index order, 80-byte draw constants, 96-byte material
uniforms, `bgra8Unorm_srgb` output and `depth32Float` less-equal depth.
No blending, double-sided as in source. Source mode7 remains alpha 1 in the
same opaque pass. Mesh bytes and base texture sizes are not complete GPU
alignment/mip/residency or FPS metrics. Standalone mip prep awaits actual
completion once; future stage owns asynchronous resource lifecycle and
accepted frame/lease checks.

Not yet included/qualified: separately owned five original point-glow
instances and ground brush stamp (already retained in existing placement
receipt), whole-scene late ink, live stage/resource sharing, physical
poolFloor/contact, desktop/PC materials, outer dissolve and global abyss or
squall mode. Existing stock formulas have those conditional features, but
this lane explicitly admits only source stock opaque West pool with abyss
0 and no squall; no silent approximation. These are isolated extensions and
not reasons to rewrite source geometry, asset/placement identity or physics.

## Independent source and actual Apple gates

Pass a separate clean exact original web source checkout (9c9b605, pinned
Three 0.187.0 npm deps), not the older art/physics checkout:

```sh
bash metal/tests/verify-pool-metal.sh /path/to/9c9b605 --cpu-only
bash metal/tests/verify-pool-metal.sh /path/to/9c9b605 --ios-sdk
bash metal/tests/verify-pool-metal.sh /path/to/9c9b605 --metal
```

The source check invokes the existing independent actual TileWriter oracle
(828 exact position words, 1,104 tint bytes, 552 original corner words, 864
indices, 105 placement and 33 separate physical floor probes), then runs
`pool-material-oracle.mjs`. It independently evaluates the actual source
four material formulas using original generated palette, camera, source
geometry, texture and Three color transfer. Six original-source test states
(overhead dry, wet, later water clock; oblique dry/mist; wrapped overhead)
produce 96 numeric actual-source triangle probes and **212** stable
independent source projected-pixel samples including every mode. Stone pixel
selection additionally requires its actual projected texture derivative
footprint below 0.8 texels, so LOD0 sampling is a qualified comparison; pixel
selection excludes edge/overlap ambiguities. The portable independently
implemented Swift numerical probe matches the source CPU oracle with zero
Float32 absolute error and rejects 9 explicit invalid owner, placement,
unsupported state, nonfinite, changed same-size rough and wrong kind cases.
The source wet-only fixture is unchanged as authored; later water clock
changes genuine source water samples. This is source/CPU evidence, not
actual GPU coverage.

`--ios-sdk` compiles this exact MSL and Swift against real Apple iPhone SDK.
`--metal` requires actual Apple Metal device/toolchain: genuine compute
readback of 96 source material probes, six actual packed-source GPU images,
opaque coverage and varied authored colors, all 212 independent stable
source pixels (RGB bound 4, stone LOD0 bound 5 in 8-bit channels), real
water-clock/mist changes and identical wet-only rendering. It also checks
original immutable GPU vertex/index buffers across all draws. No fake
framebuffer, CPU image returned as GPU, or static substitute color.

The optimized CPU source/host command and Swift parser of Apple-only files
have run successfully on Linux. **Apple compiler and actual GPU commands
have not run in this host.** The prepared gates must pass on a qualified
Apple host before actual GPU/material equivalence or app activation can be
claimed. No complete facade/world render, live gameplay or iPhone FPS claim.
