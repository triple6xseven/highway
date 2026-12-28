# Highway Afterglow iOS device IPA (isolated packaging)
This branch builds the complete unchanged web game from `9c9b6057e748332cb172de3b7a96a4158debb9c6` (exact game tree `815ef06854eda7bf56ba400b804e19a02ec5a24c`). It is the same bundled local WebKit/Capacitor application as the earlier physically played IPA, not a redirect to Pages and not the separate experimental Metal lab. The original `main` and Pages are not modified by this packaging branch.

The native shell keeps bundle ID `io.github.triple6xseven.highway`, the original title and icon, no extra native plugins, native status bar hidden, portrait/either landscape support, and minimum iOS 16. The exact local Capacitor default origin `capacitor://localhost` is preserved, including the main game's native-online origin fix. This keeps the original app's storage namespace; reinstallation with a changed signing identity or uninstalling the original app may lose local data. Existing Safari/PWA saves are separately stored and are not automatically migrated.

The Actions artifact is a **standard unsigned ARM64 physical-device IPA** with SHA-256, exact game revision/tree, wrapper revision, SwiftPM dependency revision, full web asset manifest and bundle audit. Personal signing is a separate step (no Apple credentials/provisioning profile are used on CI). The previous wrapper's exact Capacitor/npm 8.7.2 lockfiles are reused. The official `ionic-team/capacitor-swift-pm` repository is pinned at `569aa206ea1f05715ee02dadd70301c969b3fe38`; its manifest pins the release XCFramework SHA-256 digests and the final device bundle checks all seven embedded framework resource hashes against those official bytes. The final ZIP also verifies all game assets byte-for-byte, only the expected three device Mach-O files, no unexpected native resources/library paths, no extra plugins/remote WebView start URL and no active external HTML script or embedded frame. Online multiplayer and radio are intentional game features and still use their original service endpoints.

These on-build structural/provenance checks are **not an antivirus scan or a Chrome Safe Browsing/Windows Defender clearance**. A prior browser download warning cannot be dismissed based on a matching hash or an unsigned app alone. Do not ignore or disable security warnings; if a download is blocked, inspect the precise endpoint detection reason and validate with that security provider. Physical iPhone acceptance for signing, controls, audio, multiplayer, storage and sustained performance remains separate from the build. No App Store or public release publication is performed by this branch.

## Wrapper fullscreen and simulator readiness

Capacitor 8.7.2 automatically registers its built-in `SystemBars` plugin;
its default `hidden: false` overrides the bridge's initial `UIStatusBarHidden`
plist setting. The wrapper now configures only that existing plugin with
`hidden: true` and `animation: NONE`. The verifier rejects missing/changed
configuration or any extra plugin. No change to the packaged web files,
origin, view dimensions or the physical app's supported orientations is made.
Native display cutouts remain hardware cutouts; this is not a claim that
CSS safe-area insets work identically across all iPhones.

The simulator is a separate DEBUG-only test bundle, restricted to landscape
**only in that built test bundle's Info.plist**. A fixed local-origin diagnostic
controller (excluded from Release/physical iPhone compilation) witnesses
real menu draw counters/build identity, enabled launch cards, decoding of four
local WebP images, local GLB/WASM reads, errors, native status-bar and safe-area
state, CSS insets and actual header rectangles. It uses no remote URLs or
real user account, makes no game/save/steering changes, and writes one bounded
local JSON file. A GPU capability probe is only performed if the real game
explicitly reports startup failure; it is not an extra live rendering context.
The workflow polls for readiness for at most 120 seconds after launch and
retains the last measurements plus actual screenshot on success or failure.
A browser shell/PID or unavailable simulator WebGL is not marked as a rendered
playable game. This diagnostic is not physical-device performance evidence.

The LandscapeRight-only DEBUG fixture may produce a `simctl` PNG encoded as
its physical portrait framebuffer, with the landscape UI rotated clockwise.
That is a capture-encoding distinction, not a second portrait UI. The smoke
verifier first requires the unmodified game-readiness/asset/status/safe-area
checks. It then verifies complete PNG chunk CRCs and the immutable raw SHA-256,
computes exact expected physical pixels from matching native/CSS landscape
point dimensions × DPR at scale 1, and accepts a transposed physical
framebuffer only when the explicit LandscapeRight fixture is selected and
both fully ready pre/post capture witnesses have identical dimensions and
ordered sample times. The receipt includes raw pixels, expected/normalized
landscape pixels and the lossless 90° counterclockwise viewing transform.
It never rotates or overwrites the original PNG. Genuine portrait state,
wrong viewport/DPR, incompatible raw dimensions, absent/inconsistent witnesses,
unready game state, and corrupted PNGs fail. A rotated viewing copy is a
separate derivative, not a new screenshot or physical-device qualification.
