# iOS engineering handoff

Updated 2026-12-28. This is a source-controlled engineering ledger, not the
live deployment status. Recheck `main`, PR heads, CI and Worker versions
before editing or publishing.

| Lane | Pinned checkpoint | Evidence / next action |
| --- | --- | --- |
| Browser baseline | `2bb35b1ea71b80acae63d5effbf8e616adc08274` | Existing browser source; compare fresh main before starting any patch. |
| First native wrapper | `70a6e96d2721ba3260edbbb11438ce9dd820987c` | Unsigned arm64 IPA built from baseline, physical owner reported launch on PC compact profile. Current app is WebKit, not native Metal. |
| Render / lens | [PR #42](https://github.com/triple6xseven/highway/pull/42), `6d0a47581b24603bb9e65c09d6cac8504182b433` | Lossless distant skyline culling, rotation buffer lifetime, Wide default. CI pending at this checkpoint. Exact PR status must be refreshed. |
| Native online / layout | In progress | Current wrapper uses local `capacitor://localhost`; current source includes native-origin compatibility and landscape/typography fixes. Preserve local save origin. Verify physical multiplayer against the actual deployed relay; do not infer WAN behavior from source or simulator tests. |
| Native Metal prototype | `3ff52b7e027bfcaa8657253a044dd66acfb0e848` | [Same-source Mac CI](https://github.com/triple6xseven/highway/actions/runs/52223736029) passed actual gas 31 km/h, moving steer 29 km/h, Pause/Restart/mode round trip, frame lifecycle, complete Canyon Metal A/B, live vehicle, unsigned arm64 build. [Restricted Practice preview](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios) is published from this already-qualified experimental run, not the full game. |
| Bundled fullscreen R2 | `d64b2bb9a18bbbbaabd312b60bbf151cf4d92779` (web `9c9b6057`) | Fullgame ARM64 and actual landscape menu readiness verified. Physical framebuffer orientation was corrected offline, not a game change. No physical R2 or malware-clearance claim. |
| Formal native publication | `80b3288b949f6b1a4e59ee2f1d98eebfe7dea622` | Follow [NATIVE-RELEASE.md](NATIVE-RELEASE.md) for all future formal promotions; required reverse + crest/landing + Metal + real gestures at the same source, and verified prior alias. The current published test preview predates the new formal workflow gates. |

## Working rules

One owner per file, separate branch/worktree, no edits to an unrelated
checkout. Use existing golden fixtures and route/version contracts instead
of inventing a second truth. Do not deploy from an unverified branch; verify
exact source and target bindings, preserve Worker data. When releasing an
IPA, record source SHA, wrapper revision, bundle ID, build number, SHA-256,
minimum iOS, test results and known limitations. Keep old IPA available for
reinstall; do not auto-install or force a running game to reload.

Before pausing, add the exact head, verified tests, unverified gates, current
blocker and next small reproducible step. Remove superseded temporary notes
rather than duplicating the broad web roadmap.
