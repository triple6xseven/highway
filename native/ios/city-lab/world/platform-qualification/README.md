# City native platform qualification boundary (X25, test-only)

This is not a new game mode or a physics profile. It is the reproducible
cross-host qualification entrypoint for the exact X24 source candidate
(public `a501accba1747fb46b4c02df4263d1953c4130e6`, tree
`98ec45153ffba5a6f19f5adc5ed92dcb2add0818`). The only edit outside
this folder is the additive `CITY_PROFILE_QUALIFICATION` conditional
in the existing test-only Swift entrypoint; **all 32 compiled production
Swift files, original source, app defaults, data/physics and guards
remain byte-identical**. The fixed 33-file source compile manifest also
pins the exact additive test entrypoint. No fixture payload is checked
into the repository here.

## Why a profile check is a necessary next step

The existing native City Dev stage selects legacy four-tile ground
practice with default `.platform` math. X24 qualifies the explicit
stock ZXC31/Sport/clear, local six-tile archive using the **named**
`.node24LinuxX64` reference math. This is a deterministic implementation
of the selected original V8 math contract, not an instruction to select
math automatically by OS, use a different physics model, or claim
native Safari/Darwin math equivalence. There is only one physics owner.

A `.platform` session must still refuse the six-tile domain, the named
western/traffic starts, and the advanced wall/street/traffic/GreenStart/
checkpoint/Recover policies. Likewise, the direct street, traffic,
GreenStart and checkpoint kernels must refuse `.platform`. The standalone
wall math kernel itself CAN be constructed with platform math; it is not
committed movement authority. Both the actual session wall-policy gate
and its motion bridge require the named reference profile. We do not
retag that standalone kernel in tests or bypass any guard to construct a
misleading advanced platform session. The reference-policy constructor
still admits the exact six-tile source archive with at most four resident
tiles. Ordinary legacy defaults still admit the original four-tile lane.

The extra test uses the same legacy canonical source and independent
native feedback for both `.platform` and `.node24LinuxX64`. Each native
owner receives ONLY actual source raw controls after initialization;
observed source rows are read after the native tick. It reuses the
existing strict original comparator without a tolerance change, measures
selected binary64 word differences separately from strict comparison
failures, and reports original boundary outcomes plus rollback. The
platform comparison is a **diagnostic**, not an approval gate for new
policies. A failure of the named reference gates or authority guards is
an actual failing gate. An unexpected platform result is reported, not
masked by rewriting its source expectation or widened tolerance.

## Linux producer and host gate

From the reviewed checkout at repository root, actual Linux x86_64,
Node v24.24.0 / V8 13.6.233.17-node.66, with the original source Git
objects available and working Swift (tested Linux Swift 6.1.3):

```sh
q=native/ios/city-lab/world/platform-qualification
python3 "$q/qualify.py" prepare /path/to/fresh/city-canonical
python3 "$q/qualify.py" host-linux /path/to/fresh/city-canonical
python3 "$q/verify-negatives.py" /path/to/fresh/city-canonical
```

The destination parent must exist and the destination must not exist.
Temporary extractions follow the initial process's temporary-directory
configuration. The unchanged generators read original `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Preparation checks
actual OS/architecture, exact Node and V8, pinned original source tree,
Swift compile source hashes; generates all source witnesses into a fresh
staging directory; verifies the fixed, reviewed 12 SHA-256 values AND
lengths before publishing the directory. It does not accept a new hash
manifest from the produced artifact. Archive and trajectory filenames
are deliberately distinct (`terrain-west.json` vs `oracle-west.json`).
The traffic component source oracle is included for independent later
reuse; the full session checks use the authenticated registry and each
of the eight raw session traces. No dependencies are installed.

The artifact is exactly 258,736,214 uncompressed bytes (12 files):
canonical four-/six-tile source data, local traffic registry/component
oracle and all eight original raw source tapes. X21/X22/X23 tapes remain
byte-identical to their prior published source hashes; X24 Recover tape
SHA-256 `02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`.
The producer was independently rerun against the fixed manifest. Do not
commit these generated fixtures; transfer a CI artifact from the exact
Linux source job to the reviewed Apple job. Each consumer verifies the
same fixed names, lengths and hashes, rejecting extra/missing files,
symlinks and corruption. The actual host gate compiles the exact 33-file
X24 source/test entrypoint once and runs all eight unchanged baseline
modes; it then runs the additional two-profile legacy comparison and
14 precise authority refusals.

## Real Apple gate — not run on this Linux host

Pass the exact Linux-produced 12-file artifact above to an actual Darwin
Apple Swift host running the same reviewed source paths/hashes. No Node,
source regeneration, or Apple V8 substitution in the consumer.

```sh
q=native/ios/city-lab/world/platform-qualification
python3 "$q/qualify.py" verify-bundle /path/to/city-canonical
python3 "$q/qualify.py" host-apple /path/to/city-canonical
python3 "$q/qualify.py" sdk
```

`host-apple` requires actual Darwin Apple Swift (via `xcrun --sdk macosx`),
checks native executable architecture and records actual toolchain,
runs all eight exact named reference gates plus separate legacy platform
diagnostic. The result is host runtime parity for the source corpus on
that architecture, not iOS runtime approval. Host Intel and arm64 are
separate evidence; run both where available, and do not infer one from
the other. The `sdk` entrypoint requires actual Xcode/iPhoneOS SDK,
reports SDK/compiler versions and typechecks these same exact Swift
sources for arm64 iPhoneOS 18.0, arm64 iPhoneSimulator 18.0 and x86_64
iPhoneSimulator 18.0; this is compile-time only. Both Apple actions
explicitly reject Linux before attempting a substitute compiler. On this
cloud Linux host no Apple SDK/xcrun is available, so neither Apple
runtime nor Apple SDK qualification is claimed.

A later workflow should validate its exact reviewed native tree plus
source/consumer artifact identities and use these entrypoints as
separate Linux and Apple jobs. Separate actual native app build, its
single owner/renderer integration, physical iPhone test, closed-loop
coverage for additional terrain, and release remain required. If the
canonical Apple host tests fail, retain exact failing data/profile and
refuse integration; do not make platform math satisfy named guards.

## Actual Linux result from the isolated profile audit

The independent legacy feedback for both profiles reached all 2,437
actual source raw ticks in 13 traces and matched all 5 unsupported
source boundaries (twice each); no branch difference in this limited
corpus. The pinned comparator passed 235,031 original physical numbers,
229,200 exactly. The unchanged `.platform` default had 1,061 selected
binary64-divergent rows and 146 strict source comparison failures out of
2,450 observed rows including 13 initial states (2,304 passed).

* First selected word: `orbital-turn-nitro/36/heading` platform
  `3f31daaf0f2dccf0`, pinned and original source `3f31daaf0f2dccf1`.
* First strict source failure: `east-seam/94`, spring transfer index 22,
  platform `-7.635930414015893`, original `-7.635930414012495`, error
  `3.398170633772679e-12` exceeds the original `2e-12` bound. No relaxed
  tolerance. Numeric failure here alone is not evidence that the actual
  City Dev game visibly fails, nor a prediction of Darwin platform math.
* 14 exact advanced-authorization refusals; explicit canonical and
  legacy construction positive controls passed. Runtime defaults and
  supported geometry untouched. The test only measures existing profiles.

These are actual source vs optimized Swift Linux observations, no
physical handset performance, Apple SDK or Apple runtime claim.

The complete wrapper on the exact final source passed all eight named
canonical gates: default 2,437 ticks; tower 3,484; street 8,662; west
4,840; traffic 4,761; GreenStart 6,484; checkpoint 6,979; Recover 9,686
(47,333 trace ticks, including regression traces shared across modes,
not 47,333 unique route ticks). All original mode-specific assertions,
including exact histories, protected wall and traffic/Recover checks,
were retained. The final wrapper repeated the profile audit results
above exactly. Five artifact-integrity negatives failed as intended
(missing, same-size corruption, exact-content symlink, swapped archive
and trajectory, extra file). Two separately optimized, compiled source
mutants fail semantically at the exact authority witness when removing
the legacy platform wall-policy guard or the six-tile platform archive
guard. Their compiled source copies remain temporary; runtime code was
not changed. Both Apple actions were explicitly exercised on this Linux
host and returned failure before any substituted compiler was tried.
