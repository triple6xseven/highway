# Expanded City: atomic primary path repair
The previous actual Apple SDK/Metal run 52845116100 compiled 309 Swift
sources and 13 Metal libraries (47 iOS16 AIR targets), but failed before
the first capture: NativeCityRelicStorageError.malformed.

Isolated Apple job 163611786476 (run 52849113736, commit 23e55ad) reproduced
the prior owner 3/3: Foundation's URL representation changed after first
directory creation (raw/canonical URL inequality despite equal paths;
alias-child also changed path). The exact proposed owner wrote and
reopened both bitmaps 3/3 on macOS and Linux. It kept the strict refusal of
post-init directory substitution and symlink leaves. No read-time creation.
The patch resolves the closest existing ancestor and appends absent
components with directory semantics. It is not a relaxation of the guard.

This late overlay consumes exactly 309 prior expanded-relic sources
7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64,
changes one owner and produces graph
06d01b31057c22fd0c1449f367cf00f26b8f93439c12b26e782a3e226100ea12.
The extracted implementation matches the independently qualified Apple
candidate exactly. Prior Build43, direct port, Bundle ID and main are
untouched. Build44 (0.1.13) is an unsigned engineering candidate, packaged only after the strict real Metal offscreen A/A/B test succeeds; no physical-device or main-release claim.

The original real product host pickup now uses an audited real atomic
store rather than a dictionary. It checks untouched future ledger bits,
fresh independent reopening and stale write refusal alongside the exact
prior physics/camera/appearance/first-display/legacy City regressions.
The original strict actual Apple Metal isolated A/A and full-depth A/A,
real A/B removal in both encoders and no fabricated display remain
unchanged. Physical iPhone and live GPU pickup remain unqualified.
