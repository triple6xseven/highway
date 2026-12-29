# X42: original Helios physical owner 132, isolated qualification

Source: original stock City `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Baseline native graph:
`374ff5795a0d04923d187716cd58708c8c1cbd8e`. This is an additive host
qualification slice, **not an app activation, full route, GPU or iPhone test**.

X41 deliberately refused owner 133 near its western edge: actual physical
owner 132 was missing. This slice extracts actual source owner 132, not an
NPC terrain proxy or a visual bounds approximation. The new sealed scope
contains exactly [132,133,134,135,136,151,154,169,170,171,187,188,189,190].
Its 13-owner projection is byte-identical to the existing X36 archive.
Terrain height bytes: 94,136; static solids: 71; streets: 545. It preserves
source record ordering and explicitly locks fixture bytes.

## Results

Linux Swift 6.4.4, Node 24.24.0, IEEE-754 comparisons against separately
executed original production query and response functions:

* 5,180 terrain/street/curb queries, 687 shared gradients, 418 missing
  gradients fail closed, 830 positive curb samples. 96 floor (42 roof),
  672 volume (240 hits), 720 wall (120 hits), four tower-trim mutant
  negatives, 292 ordered bins. Maximum numeric/projection error zero.
* Marble wall: 1,115 face strikes, 16 rounded refusals, 576 clear, 288
  tip refusals, 277 projection-only. 55,344/55,344 exact fields, including
  response geometry, body and history. Area3 marble ids 322--325 have
  original trim 0 (tower trim is 0.21), no rail. The scope-specific wall
  overlay rejects unsupported flight, tip, multiple and rounded strikes.
* Street effects: 2,960 actual source probes, 50 ordered multi-contacts,
  23 low-speed multi-contacts, 340 signed-zero events, 59,200/59,200 exact
  fields. Adds genuine urn IDs 2243/2246/2252/2259/2262 and timber 9464
  with source disc radius/fence range and unchanged response kernel.
* The original hairpin street test is equivalent to the regular grid on
  **only authenticated owner 132** here, because its phase lies in [120,240)
  and its bend is strictly inside (-120,120). This does not admit any other
  hairpin owner. Old scopes are unchanged.

Run `SWIFTC=/path/to/swiftc bash native/ios/city-lab/world/helios-tile132-qualification-x42/verify.sh`
with Node 24.24.0 on PATH. It regenerates original-source oracle data,
checks pinned bytes, creates disposable source overlays in a temp dir,
compiles the actual existing native contact/support/response owners and
checks both genuine and negative inputs. No build artifacts are committed.

SHA256:
- terrain-helios-14.json (298,858 bytes): a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528
- terrain source oracle: 842fcb0b4004ade4ffeeedc25d4406a14d6b785aa359280ae514ab08c7044394
- wall source oracle: 4103d7fe2b14feb804a93452909f729d8068542dbffa3cbaf6952a4990714736
- street source oracle: 5d0d9bdc52286c3106b4272a99c372b215ab86309bf4a1d64ea4cfd3f552cbf0
- generated loader: 1de6d0291a759f251843001aa865eaedfc1da42a868841da65cefa6078a78ea1
- generated wall response: 0b9d7dc0d4fe865c454bffd2bca348484b53b17234d15efe5ffe15a0f5272a

The production physical admission has NOT been changed. A follow-up must
bind the exact new scope to the actual session/physical cache and prove a
full original route before any previously refused owner-133 traversal can
be admitted. Maintain the existing four-resident budget and +/-9m footprint;
do not change product activation or consume NPC-only terrain as player.
