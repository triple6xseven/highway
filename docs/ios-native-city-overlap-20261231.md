# City frame overlap qualification: Dec 31, 2026

**Do not activate two-flight rendering yet.** The current shipping Build50
and assembling Build51 retain single-flight command/presentation ownership.
This note records real Mac Metal evidence, not actual iPhone FPS.

- Exact Build50 source graph `15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de`.
- Initial [Apple run 53022434710](https://github.com/triple6xseven/highway/actions/runs/53022434710), source `033c04f`, compared 104 actual offscreen frames per run at 986×455. Nonterminal prior command observed before second encode 52/52. Depth, owner and draw counts exactly matched for all 104 frames; A1/A2 color differed at tick 0 and A1/B color at 9120/9121. Strict comparator correctly rejected. [Receipts](https://github.com/triple6xseven/highway/actions/runs/53022434710/artifacts/18353857092).
- Independently authenticated [diagnostic run 53025807963](https://github.com/triple6xseven/highway/actions/runs/53025807963), source `73218fa`, added a fourth C lane using independent second depth, while all lanes allocated both depth targets. 52/52 real overlapping submissions in both B/C, 104 actual source fingerprints per lane, 32 actual color/depth captures authenticated. [Full pixel evidence and diagnostic JSON](https://github.com/triple6xseven/highway/actions/runs/53025807963/artifacts/18356005068), SHA256 `adf75759aa4609b5119d1e31d064496fe2d0a4c95f9b1437ff89132968cfafca`.

| Comparison | Color hash differences | Captured changed RGB pixels |
|---|---|---|
| A1/A2 sequential | 7680, 9361 | 9361: 10 |
| A1/B shared depth | 0, 7680, 9120, 9121, 9361 | 0: 6; 9120: 15; 9121: 12; 9361: 10 |
| A2/C independent depth | 9120, 9121 | 9120: 19; 9121: 15 |
| B/C | 0, 7680, 9120, 9121 | 0: 6; 9120: 26; 9121: 11 |

All 104 depth, owner, draw counts, and sampled source material, camera,
traffic/parked/damage/glow/facade and transparent order fingerprints
matched between all modes. At captured differences only RGB changed;
maximum channel delta 4/255 and 26 of 448,630 pixels at tick 9120.
Tick 7680 lacked raw capture; no pixel count can be asserted for it.
Visual inspection placed the captured deviations on fluted facade columns
and distant road/curb areas. Independent depth did not remove the mismatch.
A/A also differs: no indication of gross topology loss, but exact color
repeatability is not established, including baseline. No exact gate
was relaxed. Raw screenshots are actual Metal offscreen (not presented).

**Working hypotheses, not proven:** conditional implicit derivatives /
texture sampling at fade/discard boundaries in the existing facade shader,
or implementation-dependent interpolation/rounding on the virtualized
Apple GPU. The CPU source evidence and the independent depth counterexample
argue against a stale CPU pose or shared depth hazard for the captured
frames. Further isolate actual fragment material IDs and explicit gradient
sampling at the affected coordinates before a new expensive pair run.
Do not replace texture mipmaps with level 0 or cut graphics to make a test
pass. Instrument actual layer and verify source-defined filtering.

Separate work:
- `ba01d27` original Stage seek A/A/B, 33,786 ticks and 30 exact actual
  GPU captures; Build51 integrates qualified seek and copy-only diagnostics.
- `0cf6f29` [Build51 product run](https://github.com/triple6xseven/highway/actions/runs/53026996319)
  pinned 97 resources, unchanged 95 prior assets, same iOS16/13 shader libs.
- `681d2ad` [resolution profile](https://github.com/triple6xseven/highway/actions/runs/53027362168)
  tests original Eco and two sharper render resolutions with warm Eco
  control and captures; no automatic higher resolution activation.
