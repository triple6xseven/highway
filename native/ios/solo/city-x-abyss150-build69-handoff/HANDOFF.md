# City150 → selected Build69: integration handoff

This is a private product candidate, not an IPA, default-branch activation,
or proof of physical iPhone presentation. The build owner must combine
source, flags, and resources atomically and retain the established Bundle ID.

## Immutable inputs and evidence

| Input or proof | Exact identity |
| --- | --- |
| Ashley Build69 donor | a42b2c40d4bd25c36e2855d0bbe72d66a037689f |
| Donor selected source graph (460 leaves) | 0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207 |
| Selected City150 Build68 candidate graph | 68a000bd0a92bfda8ce46626db4b7e8e54486dde5c9d5967d111b3315baa50bd |
| Build69 + selected City150 graph (460 leaves) | 5307f077f95c1d29f58cc5144e09363829c2c9ff81299fe4d9cf78d6b5ab08e9 |
| Private 85 device flags, canonical JSON SHA256 | b472bb2a74d845487d4584be09edae841b279ebb79c3a49cce227626bd26b9db |
| Exact source-only handoff | [Run 53283280145](https://github.com/triple6xseven/highway/actions/runs/53283280145), [artifact 18458993607](https://github.com/triple6xseven/highway/actions/runs/53283280145/artifacts/18458993607) |
| Full combined 460-leaf/85-flag actual arm64 iPhoneOS SDK typecheck | [Run 53283536346](https://github.com/triple6xseven/highway/actions/runs/53283536346), [artifact 18460511839](https://github.com/triple6xseven/highway/actions/runs/53283536346/artifacts/18460511839) |
| Selected City150 Build68 host (ten real outcomes; 148102 committed ticks) and SDK | [Run 53281969292](https://github.com/triple6xseven/highway/actions/runs/53281969292) |
| Real selected City150 Build68 first-frame Metal, plus 27 wet frames and Recover | [Run 53282990337](https://github.com/triple6xseven/highway/actions/runs/53282990337), [receipt](https://github.com/triple6xseven/highway/actions/runs/53282990337/artifacts/18460013354) |
| Ashley's exact six-route stock/ghost Metal on donor | [Run 53281397957](https://github.com/triple6xseven/highway/actions/runs/53281397957) |

The two Metal runs qualify their separate actual source graphs. Do not label
them as an actual link or a displayed frame of the composed Build69 app.

## City-owned postimages only

The handoff replaces exactly these seven donor Swift leaves. Preserve all
other 453 leaves, including all 19 Orchard donor deltas and qualified 1166.

| Swift leaf | SHA256 |
| --- | --- |
| CityAsterionSourcePalette.swift | eb71ad068f6d5e4f6534a37e02cfe8e7fed96980dedab2c83f6336c0f281d0e8 |
| CityCheckpoint.swift | 5cc811c86f0ea9fd2a33ee7731858c92f142c6c3558730f2bc103b6ac6ad04bf |
| CityCollisionSourceProjection.swift | 3c2bbc3d0aa9141ae11023053b28ec6a5e5f8658dbc60e92b1fae67fcf400137 |
| CityHeliosProductBindingX44.swift | 862bb60f791e82bf1a515b92d7253c682700a7dfee2f351801c12dd831efb55a |
| CityStreetResponse.swift | 00ce325a2031c077eb72f9f51f2de5463721c2dbd41c81b19b8a21ea3956f8f6 |
| CityTileArchive.swift | 52deb6feb49c506e59cf066a5e0d2081569c795133ed72a7d993eb021df4b8e9 |
| CityVehicleSupport.swift | a1c469c069b00049fc4472f01be268e403f7db7b9230c7e0e517c22342116f8b |

Reconstruct using the checked-in source-only workflow and `compose69.py`.
Compare the generated `HANDOFF69.json` and `PRIVATE-PRODUCT-FLAGS.json`
byte-for-byte with the handoff artifact. Do not copy whole unrelated branches.

Preserve all original 79 device flags and append the six private City flags
from the receipt. Do not include host or Metal test flags. Add exactly
the two authenticated siblings to the existing physical archive inventory:

- terrain-city-x-glassline-149.json, 2,759,339 bytes,
  SHA256 2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e
- terrain-city-x-abyss-150.json, 2,775,404 bytes,
  SHA256 35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71

The exact prefix inventory requirement makes piecemeal resource or flag
activation invalid. Test both a rollback (old 79 flags and old inventory)
and a missing 149 sibling / damaged 150 archive. Never silently fall back,
fabricate a drawable acknowledgment, or weaken physical admission.

## Remaining integration gates

Run the exact composed Build69 arm64 link and packaged resource manifest,
the actual selected first-frame path and selected map UI. Before a
player-facing release, verify launch on a physical iPhone, actual presentation
before controls, stable bundle ID, visible build/source, and Copy log.
Preserve existing bounded unsupported objects and route refusal diagnostics.
The separate 723 experiment does not belong to this immutable handoff unless
its exact new graph is independently qualified and then incorporated.

Suggested physical smoke: open City; map → existing Vault named stop; resume
only after visible frame. Drive north to the junction, west toward sector43.
Check the reef wall appears, Recover stops in the existing safe lane and
keeps simulated time and mileage. Verify the moving map marker, resume and
copy exact version/timing logs. Do not assert physical success from offscreen
tests or an SDK typecheck.
