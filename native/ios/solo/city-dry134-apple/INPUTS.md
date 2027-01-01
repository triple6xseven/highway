# Prepare exact private dry134 Apple proof inputs

This deterministic recipe reconstructs the exact 347-leaf observed134 graph and 104-leaf resource bundle required by `city-dry134-apple/run-apple.py`. No new renderer code, product domain, CI launch, release, IPA or source checkout mutation. The previously qualified 48, 91 and 134 physical stage graphs and archives are regenerated using their frozen source-only transforms and archived descriptors. No 63,055- or 142,618-tick old source/host route reruns. Only the exact original independent 5,935-tick `alt223` compact digital source tape is replayed, against the preserved unmodified original JS and separate observer. The graph/resource generation itself runs existing pinned Swift lexical checks, not a Metal/Apple-device qualification.

## Required existing GitHub Actions inputs

All three original artifacts were confirmed available by GitHub artifact metadata; use official `actions/download-artifact` or the already authorized artifact reader. The previous Build54 selected-resource IPA itself is unchanged, with exact content SHA below. ZIP digests are authoritative GitHub artifact metadata, not local re-archiving. Actual artifact contents are independently authenticated by this recipe and original package helper.

| Artifact name | Workflow run ID | Artifact ID | GitHub ZIP SHA256 |
|---|---:|---:|---|
| `Highway-Native-Lab-0.1.23-build54-city-contact-unsigned` | 53059959958 | 18369557160 | `55b89058c8a1a7d150f20b1a316c66ec43eedbd006217cd39021fc74ccb3f24e` |
| `city-full-source-input` | 53016917648 | 18351261047 | `c4cbbbcca78e64e8c41107ee265c7c016e24f4f3eefe4a8ea15f906202c8abb2` |
| `city-expanded-admission-source-assets` | 52888624109 | 18297229934 | `6bd7e90ab2591bf8b806b40b5380e88d406bbc37f97dc9f0ab67fc208d510b2a` |

Use the exact original downloaded `.ipa` leaf SHA `991117e4ddcbc87e34f6e465e39c82402d452822841e4a6cab466a88dbb6ed49`; no executable is copied into a new release. `city-full-source-input` must provide `collision-source.json` SHA `cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48`, `height.bin` SHA `0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a`, `height.json` SHA `2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42`; scene-assets uses prior `damage38.json` SHA `52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4`. Missing/mutated artifact leaf refuses before creating output. Exact collision sibling regenerated via existing exporter: binary SHA `891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed`, manifest SHA `64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6`.

No new dry asset bundle is needed: original frozen `city-dry134-source/evidence/` already contains all four exact assets (facade receipt 7,024B, 294,400B facade pack, 218,305B original pine catalogue and 3,720B exact original pine geometry). `city-pine-physical-source/evidence/CityOriginalPinePhysicalLedger.generated.json` (59,338B) is the exact original physical inventory. The original source GLB is fetched from the pinned original Git object, not another uploaded file. The prepare script uses these existing read-only data, no regeneration of prior camera ledger, and no new binary blobs in Git.

## Owner, source and dependencies

Use a new owner checkout separate from the Ashley repository. The recipe validates owner `HEAD=c2400efa5cdf94075fe21b2c36635b503bda8bf2`, original source revision `9c9b6057e748332cb172de3b7a96a4158debb9c6` and Git tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, original package-lock Git blob `ea006c1f6ec0842d75eb99599d9b1864d3e0a434`, existing dynamic source proof ancestor `0758bfa07f83e87b9d0e5bc50a585a1e62a037e4` on Ashley checkout. Existing product graph helper requires the exact same seven dependency commits as before; use this original source fetch prologue on CI only if not already available:

```sh
# New directory outside source checkout and prepared outputs.
OWNER="$RUNNER_TEMP/owner-checkout"
git init -q "$OWNER"
git -C "$OWNER" fetch --no-tags --depth=1 https://github.com/triple6xseven/highway.git \
  c2400efa5cdf94075fe21b2c36635b503bda8bf2 \
  60f19a3af4cd176c6677045c095b4a65c8c8aff2 \
  6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c \
  fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f \
  57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa \
  0a7d0cb408d7595b0b17517c0ecad02208e94583 \
  9c9b6057e748332cb172de3b7a96a4158debb9c6
git -C "$OWNER" checkout -q --detach c2400efa5cdf94075fe21b2c36635b503bda8bf2
```

Python 3.12+, Node exact **v24.24.0**, system `swiftc` on PATH (for existing source graph lexical checks; Apple runner uses its installed SDK). Original Three r187/0.187.0 must be the exact 1,277-leaf package SHA `1c1843e141cc0ec5d1f9b16784438c49bf039509066d7814e06bf8927750340f` (21,030,536 bytes). If `--node-modules` absent, `npm ci --ignore-scripts --no-fund --no-audit` runs **only in a newly created scratch dependency directory** from original Git `package.json` and exact lock; external install cannot silently substitute a different Three package. For offline or prior CI cached dependencies, pass an already authenticated original `node_modules` with `--node-modules`; same full exact package tree guard applies. Renderer/Three source oracle is still independently pinned. No source owner setup, npm install or checkout in user repo.

## Reproduction on CI / fresh local workspace

Download the named artifacts into `donor54`, `full-source`, `scene-assets` (artifact names and run IDs above); `actions: read` and `contents: read` sufficient for prior exact workflow downloads. Set `REPO` to checked-out Ashley repository with previous source evidence (fetch ancestor if shallow), `OWNER` as above, and one fresh scratch `INPUTS` **outside any input tree**. Run with ordinary Python checks enabled:

```sh
REPO="$GITHUB_WORKSPACE"
INPUTS="$RUNNER_TEMP/dry134-inputs"
DONOR="$(find "$RUNNER_TEMP/donor54" -type f -name 'Highway-Native-Lab-0.1.23-build54-city-contact-unsigned.ipa')"
# Set TOOL_DIR to the directory containing this frozen script and renderer runner.
python3 "$TOOL_DIR/prepare-apple-inputs.py" \
  "$REPO" "$OWNER" "$DONOR" "$RUNNER_TEMP/full-source" "$RUNNER_TEMP/scene-assets" "$INPUTS"
# Alternatively append: --node-modules "$EXACT_ORIGINAL_NODE_MODULES"
# Inputs now match prior exact graphical plan; actual Apple validation is separate.
python3 "$TOOL_DIR/run-apple.py" \
  --original-source "$INPUTS/source-pair/original" \
  --oracle-script "$REPO/native/ios/solo/city-dry-network-source/addendum-source/verify-sparse-camera-apple-tolerance.mjs" \
  --islands "$INPUTS/dry-assets/islands.glb" \
  "$REPO" "$OWNER" "$INPUTS/graph" "$INPUTS/dynamic-overlay" "$INPUTS/dynamic-overlay-sha.txt" \
  "$INPUTS/resources" "$INPUTS/dry-assets" "$INPUTS/CityOriginalPinePhysicalLedger.generated.json" \
  "$INPUTS/tapes/alt223.json" "$RUNNER_TEMP/dry134-apple"
```

For preparation only, omit `run-apple.py`. For a lexical plan on non-Apple, invoke `run-apple.py --check-plan` with same positional inputs and a new output. The real Apple runner must have a real Metal device. This preparation does not claim SDK/Metal/GPU, actual drawable display, product City availability, performance/FPS or physical iPhone qualification.

The local reconstruction uses existing `city-product-57/prepare.sh` graph recipe and `product-garage-entry/prepare.sh` SHA guards. The sole adaptation is replacing the checked fetch prologue with a read-only symlink to the explicitly supplied exact owner; the actual generation bodies remain byte-identical. All intermediate files are scratch, source graph recipes never modify the original checkout. Existing `bundle-root` is moved into final `resources`, no duplicate base asset tree or copied donor executable; original inferred 91/134 archive additions and exact cooked collision sibling complete the 104-leaf tree. Other dry assets are already Git evidence and copied only once. The existing camera-overlay script requires the prior authenticated facade receipt relative to its scratch output; symlink only to the same exact receipt path, not another pack. The dynamic scene overlay manifest matches original 13 leaves byte-for-byte, with no build or camera ledger regeneration. All qualifying route source/audio/gameplay behavior remains unchanged by this preparation. Root CI only needs staged inputs and final proof logs; do not upload scratch historical snapshots or raw large user-private content.

## Actual completed input verification

Fresh workspace reconstruction from actual authenticated existing donor54/full-source/scene-assets: canonical observed134 graph **347 leaves** `41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c`; resources **104 leaves**, **65,690,278B** `904b3f6805c3e2176de58c72c2c634f57df43da1228e8caeba2cc496e54acb1f`; exact dynamic manifest13 `cd8db424a7c061c9711fc4aed6a468c94de45c5aede03d9c5d24e138e4374bed`; original independent alternate `5,935` ticks, exact tape `c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2` (no travel, continuous source, no new pressure/contact, original recovery halo demands missing240). All existing source seals match. Actual modified height-manifest negative rejected exit1 with output absent. Original exact Three full-tree package validated. Existing frozen `run-apple.py --check-plan` using only prepared fresh graph/resources/dynamic overlay generated exact prior 224-source graph `b3177666365e1d65493ae92d059bc793b67005a4e6977f3d394a1257657e21c8` / 13 shaders; `ApplePlan.json` byte-identical to frozen renderer plan SHA `5ca044e1c908e75a588b3bcf1a13579c5b3d422fcb38506578b6c5a4e1e833b5`. No GPU result.

Preserve `AppleInputs.json` (canonical exact graph/resource member SHA inventory), `input-result.log`, `reconstructed-plan.log`, `negative-result.log` and the input preparation script SHA manifest. Root owns actual Apple CI launch and product decision.
