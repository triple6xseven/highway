# Bundled iOS publication boundary

Dispatch **Publish Highway bundled iOS** from `main` only after a reviewed
exact wrapper commit and completed green **Highway bundled iOS diagnostics
candidate** run. Select its exact run ID, attempt and wrapper SHA, plus the
currently published *bundled wrapper* SHA and exact latest IPA SHA-256 from the
downloads ledger. The web game is pinned to 15de3f197458577e654bf5d1dd4d99cb92c61ee2;
`web-assets.sha256` is the exact 66-file manifest, verified independently
from two locked builds, including four source-pinned original MP3 files.
The previous published game is 9c9b6057e748332cb172de3b7a96a4158debb9c6;
compare-and-swap validates the previous immutable version against that game. The reviewed producer workflow hash is fixed: a deliberate change to
the producer workflow, web source, asset manifest or diagnostic schema must
be reviewed with a corresponding trusted-main verifier update, never by
weakening qualification through dispatch inputs.

Read-only qualification queries the same repository's official Actions API
for the precise successful run, complete attempt, five required successful
steps, successful artifact upload steps and exact artifact IDs, digests and
creation intervals. It fetches git objects only to check branch/source/history,
not executing anything from the candidate. Official GitHub download-artifact
(v8.0.2, full commit pin) retrieves raw ZIPs and fails on digest mismatch.
The trusted main program also hashes the ZIP itself, parses bounded exact
members, validates the device stamps, Mach-O, framework hashes and all 66
web asset bytes against the fixed manifest, compares independently computed
IPA audit against the candidate receipt, independently validates raw
landscape screenshot and two ready witnesses and the actual rendered-menu
private-field-free local diagnostic journal. Only the independently qualified
IPA and public provenance/qualification receipt move to publication. This
checks build provenance and simulator readiness; it is not antivirus or
physical iPhone runtime validation.

The write-token job checks out trusted main and current downloads branch data,
rechecks original candidate metadata, verifies the normalized artifact SHA-256,
and stages only the five explicit publication paths in one compare-and-swap
commit; ordinary non-force push rejects any concurrent downloads-branch
advance. Only a byte-identical same-candidate publication can resume after an
uncertain successful push/CDN failure. Original bundled identifier, local save
origin, web game source, Native Lab IPA/alias, historical checksums, and existing
global GitHub Releases are untouched. A separate `ios-bundled` environment
records successful publication after the real public alias, immutable version,
checksum and exact manifest have been fetched and verified. GitHub's repository-
wide Latest Release is intentionally not displaced. The original clickable
main README link continues to select the bundled latest alias.

Hermetic negative controls: `python3 tests/wrapper-ios-publication-test.py`.
The publisher does not access a private browser session or an extracted
archive URL outside GitHub's own official Actions artifact mechanism.
