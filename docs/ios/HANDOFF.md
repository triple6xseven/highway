# iOS engineering handoff

Updated 2026-12-28. This is a source-controlled engineering ledger, not the
live deployment status. Recheck `main`, PR heads, CI and Worker versions
before editing or publishing.

| Lane | Pinned checkpoint | Evidence / next action |
| --- | --- | --- |
| Browser baseline | `2bb35b1ea71b80acae63d5effbf8e616adc08274` | Existing browser source; compare fresh main before starting any patch. |
| First native wrapper | `70a6e96d2721ba3260edbbb11438ce9dd820987c` | Unsigned arm64 IPA built from baseline, physical owner reported launch on PC compact profile. Current app is WebKit, not native Metal. |
| Render / lens | [PR #42](https://github.com/triple6xseven/highway/pull/42), `6d0a47581b24603bb9e65c09d6cac8504182b433` | Lossless distant skyline culling, rotation buffer lifetime, Wide default. CI pending at this checkpoint. Exact PR status must be refreshed. |
| Native online / layout | In progress | Current app uses local `capacitor://localhost`; existing relay client and server origin policy are Pages-only. Preserve existing local save origin. Verify native origin, rejection of other origins, old web client, actual server release. UI typography and horizontal layout validated independently before integration. |
| Native Metal prototype | Source-authorized, isolated branch under construction | First native arm64 Kaido build and host tests passed (2afe8af, CI run 52198359058); simulator qualification pending. ZXC Mobile primary candidate transfers a separate 45-second original-physics recording and exact exterior; Kaido remains control. Standalone drivetrain/TickClock parity is under host CI, not active simulation. Recheck exact candidate head and CI. No live driving or multiplayer claim. |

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
