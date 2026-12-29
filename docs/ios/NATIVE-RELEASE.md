# Native Lab publication

The **Publish Highway Native iOS** workflow is independent of Pages and the
bundled full-game IPA. Dispatch it from `main` only, after reviewing the exact
native candidate and its branch. Inputs:

- `source_ref`: full source branch ref, e.g. `refs/heads/dot/ios-restricted-practice-ui-20261228`;
- `source_sha`: its exact, current 40-digit commit;
- `previous_source_sha`: full source SHA of the native IPA currently published;
- `previous_ipa_sha256`: checksum of the currently published native latest IPA.

Read the current [download index and sums](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios)
before dispatch. Once present, `native-latest.json` identifies the exact
current native source and SHA-256. A changed native alias, older source,
advanced source branch, or concurrent downloads commit prevents promotion.
Independent native branches may diverge; the expected prior identity is
explicit, and the incoming head must be newer and not an ancestor of it.

New dispatches require the native crest/landing parity and full-scene Metal
projection checks on the candidate source. These gates are mandatory; a
candidate predating them is not admitted by the new workflow. An existing
workflow run retains its previously pinned workflow and qualification.

The read-only jobs verify optimized native reverse and crest/landing behavior
against the pinned web oracle and execute the full-scene projection's actual
macOS Metal render/readback (not CPU-only or SDK-only), compile the explicit
unsigned arm64 Practice IPA, and run
the selected real-gesture iPhone simulator XCTest in Release configuration,
at the same immutable source revision. A failing or skipped test does not
deploy. Its result bundle is retained for diagnosis. The write job runs the
publisher from the trusted main workflow revision (never from candidate
source), verifies the device package and its producer digest, then commits the
new immutable version, native latest alias, updated checksums and ledger on
`ios-downloads` together. The bundled IPA and older native packages remain
unchanged.

After verifying that public alias and manifest, the same trusted publisher
creates a **GitHub Release** at `native-ios-<full-source-SHA>` (the tag
points to that exact source commit). Its draft contains the IPA,
release-specific `SHA256SUMS.txt`, and `native-latest.json`. All three
uploaded assets are read back before publication, and their canonical public
URLs are checked afterward. These are native-only, versioned releases; no
historical tag, asset or release is overwritten. The repository-wide Latest
label is requested only if existing releases are verified older native ones
(or no other releases exist), not if an unrelated or newer/unknown release
is present. GitHub does not provide an atomic compare-and-swap for this label;
the release list is rechecked immediately before publishing our own draft.

[Native IPA releases](https://github.com/triple6xseven/highway/releases)

The `ios-native` environment appears under GitHub Deployments when the publish
job starts after all qualifications. GitHub associates that environment run
with the workflow's main revision; the run name and public manifest identify
the actual native source. The deployment succeeds only after the actual public
download URLs, checksum manifest, index and GitHub Release assets are verified:

[Latest verified unsigned native IPA](https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/Highway-Native-Lab-ZXC-latest-unsigned.ipa)

If publication commits but public-cache or GitHub Release verification fails, use **Re-run
failed jobs** on that same workflow run while its device artifact is retained.
The exact already-published receipt and byte-identical IPA may be reverified
without another commit. Existing draft assets are reused only if they match
the expected bytes and receipt; partial, foreign, or different assets are not
deleted or replaced. An exact previously published release is verified but
never edited or re-promoted. Do not start a fresh run or override an old alias
checksum just to clear a failed deployment. If the receipt no longer matches,
inspect the current index first.

Local regression: `python3 tests/native-ios-publication-test.py` and
`python3 tests/native-ios-release-test.py`. These tests
exercise only publication and validation logic. A green native release does
not prove sustained FPS, thermals, or physical iPhone launch; it remains a
restricted experimental practice build, not a fully ported game or cross-play
client. Sign with your authorized account; never place signing credentials
or provisioning profiles in this repository.
