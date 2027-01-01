# Original world street-distance math, no active scope change

The existing CityTileGrid uses a hand-maintained admissible hairpin owner list.
The original pinned atlas uses one source formula based on wrap and its 720
Float32 bend samples. Those precise samples are already compiled into the
existing tile grid and match the full authored bends binary byte-for-byte.

`Helper.txt` is a reusable source-only helper with the original JavaScript
rounding order and wrap math; it does not replace any admission method,
residency check, collision/ramp/floor function, or live physics. It is not
enabled in the product. Qualification at the future typed full-world owner
layer is required before switching the actual admitted query.

Reproduce with Node24 and actual Swift using the exact hardened scope41
graph and pinned original checkout:

```
node witness.mjs ORIGINAL_OWNER PINNED_SOURCE_ROOT WITNESS.json
python3 -B verify.py HARDENED41_GRAPH WITNESS.json FULL_SOURCE/bends.bin
```

Actual host results: 66,453 original JS samples across all 324 owners,
including dense branch edges, wrapped coordinates, seam points and a
deterministic 20,000 sample random sweep. 9,854 old41 samples preserve
existing admitted result exactly, no old refusals. Zero numerical residual
over all values, three invalid coordinates rejected. No geometry, GPU,
physical-tick, product-release, or physical-iPhone claim.
