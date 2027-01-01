# Apple offscreen qualification, 2027-01-01

These are actual experiment results, not release approvals. Build 58 is the last qualified delivered IPA. Neither candidate is activated.

- Glow: run 53087335177, artifact 18381180830, ZIP SHA256 88bed78b07782d7b33b0feb9f60673a34562ef9cd50ff42f26616c26fd1505fc. Actual original source/111 glow rows/5,233 words and draw plan matched. Four real offscreen commands. A1=A2=B1 color, B2 differs in two adjacent pixels (60,189 and 61,189), all three channels +1 code value. Depth and alpha exact for every pair. Strict color failed; do not assemble health+glow Build59 using this receipt. Cause unresolved. No physical-device conclusion.
- Terrain: run 53086820818, artifact 18381541008, ZIP SHA256 9caf3fbac284575b2b11c0b6bc9484d77bc69693a87d3a1d305939bb1936d7ec. Independent reexecution of the original comparator over raw files produced exactly the attached JSON, status 2. Thirty real frames, all 75 pairs depth and alpha exact; 19 eligible bins/24,967 vertices exact across all four MRT planes, and three forced mixed negative controls differed. Tick zero has same-arm baseline and candidate color differences, at most one RGB code value. Warm median paired GPU gain -0.0473195 ms; GPU p95 10.723583 to 22.602512 ms. CPU p95 7.02253 to 8.424437 ms. No demonstrated gain, strict color control failed, no activation and no unmodified rerun.
- Build59 ARM64 SDK link independently passed in run 53086588484; that is not a successful visual gate or an IPA.

No source shader, draw order, quality, asset, physical scope, product version, or release changed by this record. Actual raw data remains in the identified GitHub Actions artifacts.
