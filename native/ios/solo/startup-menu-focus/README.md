# Native Lab 0.1.9 (40) — startup focus candidate

Reported by Ashley on physical iPhone: build 39 displays “Waiting for active
native menu”, no usable mode. The exact string and gate are in the real
Build39 UnifiedNativeModeApplication. This is different from the prior
City-black-frame issue; root cause on the phone has not been measured.

The previous focus predicate combines scene callback, exact scene state and
UIApplication.applicationState (a global aggregate in a scene-based app).
Apple documents using the individual scene delegate for scene lifecycle.
The new single-window host uses the real callback and exact UIWindowScene
state. It handles the same scene's didActivate notification and a bounded
reconciliation after an early activation callback (four delays, total
882 ms). Resign/background/disconnect invalidate all pending tickets.
Manual menu retry is limited to the exact key foreground-active scene,
and the existing build/lease/cleanup gates remain. An inactive scene
cannot activate a mode merely through a stale timer or a retry button.
The fallback now displays the actual scene/phase rather than an unexplained
endless status. There is no global polling or gameplay timer.

The original Build39 graph is pinned, and only its application owner and
one small pure focus helper differ. Original game resources, Metal shader
sources, mode owners, physics, direct port and Bundle ID stay unchanged.
This is a startup-only same-bundle engineering IPA, not a fourth edition or
a full-game release. The previous rendering qualification is not a new
runtime result; this build needs physical iPhone launch confirmation.

Host: 232 Swift cases, counterexample to old global focus conjunction,
all delayed observation patterns and revoke/stale ticket patterns.
App: actual iPhoneOS SDK default and diagnostic graphs, optimized ARM64
binary, original Metal libraries, independent unsigned archive verifier.
Physical iPhone acceptance: cold launch in landscape, visible usable
catalogue, City and Passes choice; return to menu; background and reopen;
do not allow a stale launch when inactive. If waiting persists, report
version 0.1.9 (40) and the displayed scene/phase. No main pointer change
until the relevant device confirmation.
