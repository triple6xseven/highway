# X36 / Helios physical archive (schema 3)

This source fixture adds seven original City v4 tiles to the earlier six-tile physical archive. It does not activate a stage, widen an old schema, add another app, implement driving, or qualify GPU rendering. It has no network or asset download dependency.

| Scope | Tiles |
| --- | --- |
| All 13, in wire order | 133, 134, 135, 136, 151, 154, 169, 170, 171, 187, 188, 189, 190 |
| Existing six (schema 2) | 169, 170, 171, 187, 188, 189 |
| Intentionally unavailable | 152 and 172 (extra pools); 153 (extra pool and floor ramp) |

**Source:** original City commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Tile selection uses physical region 4, not the human-facing district label. Atlas base heights are not a pool/ramp floor solver. Only the two previously qualified pool records and four existing ridge14 mouth-rail shapes are present.

`terrain-helios-13.json` is exactly **277,524 bytes**, SHA-256 `deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529`. Its fields and identities follow schema 2; only the schema number, coverage and referenced records change. There are 67 static and 508 street records (distinct namespaces), 21,853 original Float32LE height words (87,412 bytes), 3,328 static wall cells and 468 ordered street contact bins. A street record may be outside the tile that references it.

**Verification** (from this directory, Node 18+ with Git, tar and the pinned Git object available):

```sh
node export.mjs --check
node check.mjs
```

The exporter loads the pinned original JS modules, checks atlas height samples against the source elevation function, queries all wall cells and street bins, and reproduces the exact fixture bytes. Use `--write` to regenerate the locked file. The independent readback recomputes memberships, masks and bins from collider geometry; compares all 574 shared edge words (14 edges); and projects the six original tiles and their record closure back to the exact packaged 129,503 bytes. Negative controls cover foreign or missing tiles, pool and ramp scope, wall and street membership, rail fields, source metadata, a seam mismatch, and an interior height corruption. These tests are CPU/source checks, not iPhone runtime or performance measurements.
