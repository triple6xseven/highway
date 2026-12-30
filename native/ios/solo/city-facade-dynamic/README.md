# Original dynamic facade source/Metal candidate

The previous Asterion population capture retained the original indexed
geometry but omitted tags 160–183 and 200–227. These are **not new surface
materials**: the original vertex shader maps them to three marble-arch
matrices and 28 shelter matrices, then evaluates the existing ordinary facade
material. Preserve the existing source vertex IDs, UV corner, original tint,
periodic translation, material, and index order. The optional vertex entry
shares the original fragment and textures; the static entry is untouched.

- Seven original shelter owners and the original Marble Arcade arch.
- Derive all four pieces of each shelter from actual authenticated index bytes
  in first-encounter order: no duplicate authored meshes or synthetic rubble.
- Compute original rigid transforms, source smoothstep, direction, timing,
  reduced motion, expired arch hits, and shelter settlement against the
  original 3 m triangular atlas. Shelter rebuild is explicit absence of the
  authoritative event, not an arbitrary duration cutoff.
- The complete uniform ABI is 31 matrices / 1,984 bytes, below the inline
  vertex-argument limit. Existing index buffers and source bounds stay intact.
- Exact original Three source is run for controlled damage/presentation
  fixtures. These are not new physical collisions. The 2,461-frame original
  route witness proves reinstated original index windows; only two tagged
  owners (148,167) were selected on that route.
- The controlled host uses the previously authenticated sealed base-elevation
  atlas (identical original Float32 grid), not a player floor or collision
  grant. The future live visual owner must use its authenticated visual
  terrain and actual street/shelter ledger; it must not invent events.
- Apple compile uses Metal 3.0 and **iOS 16.0** explicit minimum and the
  Build41 deployment guard. The independent Mac compute readback runs the
  same optional vertex transform helper over actual original tagged vertices.
  It is not a presented City frame, and the original clear-only fragment
  qualification does not silently admit wet/abyss/PC parameters.

No shared Stage owner, playable mode, IPA, or Bundle ID is changed. The
expanded native shared renderer and original shelter/arch physical
authority remain gated. In particular original shelter fracture/rebuild and
paired arch support collision rules require a separate physical receipt
before these transforms may drive live gameplay. Never substitute identity
matrices for a missing authoritative damage ledger.
