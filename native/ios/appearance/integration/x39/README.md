# Ashley garage handoff: current unified graph

The directory name follows the initial X39 review. **Do not integrate against
the branch name alone.** X36 added data-only scope, X37 added deterministic
math/material qualification, X38 added a wet/contact qualification, and X39
`be4c2db` fixed a wet-probe type check. The repo has since advanced to
**X44 `c2400efa5cdf94075fe21b2c36635b503bda8bf2`**. This checkout already
imports Ashley `57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa` into a prospective
single product graph. Don't reapply the six X34 transformations on top of it.

## What is actually in the graph

* 152 source owners in the untouched published X35 baseline.
* 165 in the X44 joined candidate before Ashley; appearance qualification
  changes nine and adds 26. The separate X44 typed material delta adds one
  and replaces two others disjoint from all nine. The result is **192**
  sources and one original app entry. The combined receipt is
  `6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55`.
* This boundary adds exactly **one existing Agent X source**,
  `world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift`,
  and one new Ashley garage-to-admission adapter. It does not import Agent
  X's physical Session/Stage qualification overlays into the app. Further
  new garage sources enter via an **explicit manifest**, never a recursive
  glob. The only optional replacements supported are Ashley's own original
  `ZxcNativeGarageHost.swift`, `NativeGarageTuningEditSession.swift` and
  `NativeGarageTuningBoardController.swift`, at their exact paths; no City
  owner may be replaced here. The owner-guard source list adds the latter
  scope fixes and fleet accessory input pair.
* There is no new app, target, save schema, drawable, scheduler, physics
  owner or publication in these tools.

### Reproduce a clean source graph

From the Ashley checkout, with Git, Python 3 and the Swift compiler on PATH:

```sh
set -eu
tmp=$(mktemp -d)
x=$tmp/exact-x44; g=$tmp/x44-combined
q=native/ios/appearance/integration/x39
git init -q "$x"
git -C "$x" fetch --no-tags --depth=1 https://github.com/triple6xseven/highway.git \
  c2400efa5cdf94075fe21b2c36635b503bda8bf2 \
  60f19a3af4cd176c6677045c095b4a65c8c8aff2 \
  6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c \
  fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f \
  57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa
git -C "$x" checkout -q --detach c2400efa5cdf94075fe21b2c36635b503bda8bf2
PYTHONDONTWRITEBYTECODE=1 python3 -B "$q/prepare-combined.py" "$x" "$g"
python3 -B "$q/verify-negative.py" "$x" "$g"
python3 -B "$q/verify-wave.py" "$x" "$g" --report "$tmp/base-only.json"
bash "$q/verify-mechanical.sh" "$x"
```

The first command calls the pinned owner's canonical generators on actual
source and checks both generated input/flag lists against the sealed
X35/X41 receipts. It then uses the actual X42/43/44 producers through both
disjoint merge steps. It does **not** repeat the older two-branch history
qualification; copies of already byte-verified baseline inputs are sufficient
for this scope. All scratch files live outside both checkouts. For a larger
wave pass `--sources wave.json` (an explicit JSON **array of repository-
relative paths**). Production extensions only, no tests/host stubs. The
source report lists SHA-256 per changed file. Old source bytes and flags,
single entrypoint, no duplicate/symlink/overwritten Stage are enforced.
Default and opt-in compilation both read the same private snapshot of the
listed sources. Local Swift lexical parsing is **not** iOS typechecking.

On an actual Mac use the same commands adding `--apple-sdk` to both
`verify-wave.py` and `verify-mechanical.sh`; the former uses the existing
arm64 iOS 16 target and the genuine SDK, reports the actual toolchain and
typechecks *both* existing flag sets. A verified `x44-combined` directory can be
transferred once to the Mac. It contains only pinned original sources and
receipts; revalidation occurs before use. This workflow does not link an IPA
or authorize any code path to display a preview.

### Saved setup → qualified value, not installed physics

On the main actor, immediately at the proposed **future** drive handoff:

```swift
let qualified = try NativeGarageMechanicalBridgeX44.prepare(selected: handoff, store: store)
// Agent X owns admitting qualified.request in a fresh, drained session.
// Neither preparing it here nor saving it is an installation.
```

The bridge re-reads the exact durable vehicle/revision/selection, rechecks
the complete source calculation, then invokes Agent X's actual X44
qualification (Street, Drift, Grip or Highway on ZXC with the qualified
stock parts/dials). It can't create a session or prove the car is running
the setup. Agent X may separately revalidate/consume immediately when
opening a real new session; keeping this returned value across another
save, `await`, owner change or reconstruction isn't fresh authorization.
Do not post an installed observation without actual session/lease evidence.

Host test uses two independent file-store instances and the genuine X44
value projection (no shadow config class): six accepted records, four
distinct 62-word projections; 39 typed refusals including stale/ABA,
invalid on-disk bytes, unsupported presets/hardware and 32 foreign cars.
No physics session installed, no writes caused by admission, zero repairs
of rejected corrupt bytes. The real Stage physics replay from Agent X is
independent evidence, not claimed as a test of this new garage API.

## Agent X's remaining actual controller boundary

* The current graph's **CityModeStageController** still routes touches and
  CADisplayLink to the drive adapter. It doesn't instantiate or present the
  new garage simply by importing its source.
* **CityPracticeStageAdapter.advance** calls `stage.advance(seconds:run:…)`
  before sampling a visual. It is not a legal way to request a paused
  cosmetic redraw, not even with fabricated `dt == 0`.
* **CityPracticeStage.pause** invalidates the run and its frame epoch. Its
  `x33CurrentView` guard requires the current *live* run, matching immutable
  pose, view/admission and material; the previous submitted frame may not be
  replayed in the new paused scope. `CityPracticeFrameEvents.stop()` clears
  old display observations, and `submitted` currently requires an active run.
* Agent X must add a separate one-shot **paused-scope** submission to these
  existing owners, with the same actual queue/layer. Retire on focus, owner,
  epoch or mode change, preserve prior in-flight command retention, and
  coalesce rapid garage choices. It must not synthesize a run, tick physics,
  reset manual orbit, or report application from command completion alone.
  Feed only its matched actual command terminal **and** positive presentation
  callbacks to the existing appearance receipt bridge.
* Acceptance in one real Native Lab: open a non-stock ZXC kit and paint,
  verify first visible frame, cancel to exact previous appearance; apply an
  alternate kit only after presentation, reopen/relaunch and verify stable
  save. Check both orientations, orbit retention, pause/background with a
  pending preview, no additional drive ticks, and unchanged old-stock fallback.
  Simulator/SDK, offscreen Metal and actual XS Max checks remain distinct.
