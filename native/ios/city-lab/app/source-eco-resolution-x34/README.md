# X34 original Eco GPU resolution

The X26/X33 native passive surface currently uses the iPhone's **native** screen
scale to allocate the 3D drawable. This is inconsistent with the original
fixed stock Eco render lane: src/graphics.js chooses scale 1.1 and cap 930000,
and the untouched FrameBudget starts at level0/reserve0. On a high-density
896×414-point, 3× display, native full scale submits 3,338,496 pixels
per color/depth target; original source Eco 985×455 =448,630 pixels,
7.44× fewer. This is a pixel-count comparison, not observed iPhone FPS.

The new pure source-derived function and exact disposable surface overlay
keep the actual UIKit window geometry, all touch zones, safe area and HUD
unchanged. Only CAMetalLayer drawable and matching depth extent use the
source rendering scale. No dynamic reduction/catch-up or fake resolution
report; later explicit higher quality settings remain separate. The original
portrait/blocked constraints remain fail-closed.

`bash verify-source-eco.sh` executes actual original JS planner/budget at
10,008 bounded deterministic point-size/DPR cases and compares native Swift
exact pixel dimensions, exact scale, seven invalid controls and a compiled
wrong-retina-scale mutant. No UIKit runtime or actual GPU qualification.
