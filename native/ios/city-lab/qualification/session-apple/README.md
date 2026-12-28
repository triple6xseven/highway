# x13 native City canonical Apple qualification (inactive)

Independent read-only qualification on immutable x13 source commit
`3f55bc69fe92e200b8221ba6c9e4c7b38e1595f6` (tree
`faa4c2a25f80010de4918e32cb4f54eb48ec34df`). No x9–x13 source, source
generator, original numeric predicate or other owner's code changes are
permitted in this branch; `reference_bundle.py` checks the exact source
and fixture trees, the immutable base ancestry and the allowed additions.
The original actual bundled City source remains
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`.

## Reference identity and CI transfer

The existing unmodified `generate-session-oracle.mjs` ran independently
twice on **linux/x64 Node v24.24.0 V8 13.6.233.17-node.66**. Both files
were byte-identical: 7,121,287 bytes, SHA-256
`2016a28f0d7ce4fb9f05468c49c24967ef85c0225889dfe4e0de080c790eea7d`.
This covers 2,437 actual original unobserved `City.step` ticks over 13
raw-command tapes, five genuine source refusal boundaries and 10,497
original street-footprint probes. No Swift-generated expected state.

The read-only Linux CI producer invokes that exact original generator on
the named runtime, checks the fixed digest, source, full-tape shape and
negative admission controls, then uploads one immutable artifact. The
actual Apple arm64 host consumes only the producer's artifact ID for the
same repository/run, with action-level archive verification and a strict
same-attempt byte-identical receipt including candidate SHA/tree, x13
base, original source, exact input fixture/gate hashes and oracle digest.
No alternate Darwin JS generation or default profile selection occurs.
If the same run's previous attempt is offered, the gate rejects it: rerun
**all jobs** for a fresh same-attempt receipt. No artifact release/push.

## Apple evidence versus host evidence

The consumer uses the unchanged x13 Swift test and exact source list,
optimized Swift `-O` and the explicitly named `.node24LinuxX64` profile.
The test independently initializes the real 4-tile source-derived City
and feeds only recorded **raw commands** to the native session; expected
JS state is read after each committed native step and never injected.
The strict original absolute `2e-12` and relative `2e-13` gates remain
unchanged, with exact Float32 patch words, clock, contact identity and
refusal checks. The workflow requires actual Apple arm64 and separately
uses the actual iPhoneOS SDK to typecheck all 25 production Swift sources
(`arm64-apple-ios16.0`); the host test is not a device binary or phone
run. No device performance, Metal, online, full City, shipping app or
activation claim. A discrepancy on the actual Apple runner remains red;
we do not regenerate a Swift oracle or adjust any tolerance.

## Reproduction

Fetch the exact original pin (the existing source generator archives only
its original JS/JSON source, not media), then execute from exact committed
qualification branch (Linux producer profile):

```sh
git fetch --no-tags origin 9c9b6057e748332cb172de3b7a96a4158debb9c6
q=native/ios/city-lab/qualification/session-apple
tmp=$(mktemp -d)
python3 "$q/reference_bundle.py" generate "$tmp/canonical"
python3 "$q/test_reference_bundle.py" "$tmp/canonical"
bash "$q/verify-consumer.sh" --host-only "$tmp/canonical"
```

On an actual macOS arm64 consumer with the iPhoneOS SDK and the exact
receipt for its current source/run/attempt, use `--require-apple` instead.
Real CI is necessary for Apple qualification; Linux must not claim it.
