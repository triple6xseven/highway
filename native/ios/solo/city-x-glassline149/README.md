# City X: Glassline 149 exact source candidate

Build66 PR #74 (36f770f121ae965b79af23f076882e91cd5ef241). This is a separate
City-only data and route qualification lane, disjoint from #76 (orchid contact),
not a runtime activation. No edit to Stage, shared renderer, product flags,
Tidal, Web or the existing archive.

The exporter pins exact 147 and original complete source/height bytes;
retains all old records; adds owner 123 (4 static, 42 street) and 141
(4 static, 38 street) without borrowing neighbouring records. It verifies
four seams, each with 41 exact float-word matches, and refuses scope mutation.
Candidate schema16 has 149 owners, 500 statics, 4838 street records; its
2,759,339 bytes have SHA256
`2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e`.
The 43 data projection is retained only as a wet negative digest, not a dry
admission. It requires separate reef/underwater qualification.

Source-route driver runs the unchanged pinned original and the existing
independently instrumented original together at 120 Hz, comparing every row.
No initial travel or injected position. Exact commands and output tapes pinned:

| route | ticks | first old missing halo | new scope | Recover |
|---|---:|---|---|---|
| Glassline 149 | 21233 | 19348: 123 | 123 and 141 only, no hits | owner 141 |
| Other lane | 20122 | 18237: 122,123 | refuses 122, also requires 140 | original 141 |
| Abyss 43 | 14071 | 13324: 43 | refuses 43; ocean depth 1, reef boundary visible at end | original 43 |

Source 123 enters at 19438; 141 at 20635. Original Recover actually invokes
travel after the tape, preserves elapsed time and mileage, zeroes velocity and
adds exactly one intended warp. Each emitted tape carries complete state rows,
source footprint and receipt hashes for subsequent Swift Stage/Metal replay.
Use the positive and both real negative paths; do not broaden supported owners
because a neighboring path is visually reachable. Physically selecting these
owners, existing contact effects, Apple color/depth, real iPhone presentation
and performance remain unqualified. No IPA, release, or merge.
