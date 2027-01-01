# Tidal authored outskirts + explicit Health/Send log: private source-only graph

Input exact Health/Send 345-source graph 223a4d1c…; output exact 345-source
graph edb9f1d8…. Replace only three pinned Tidal owners. The remaining 342
Swift leaves are byte-identical. In particular City health trail, log client,
Tidal HUD and controller, stock City glow are not changed by this composition.
This applies only to the disabled-by-default no-PIN log graph. A future endpoint
or PIN owner requires a fresh exact graph and independent qualification.

The independent City offscreen source projection reconstructs the original
215-source inventory from the four pinned roster inputs and verifies the raw
City input inventory is byte-identical to the Health/Send-only graph. None of
the three new Tidal owners belongs to that roster. The only normalized prior
City diagnostic suffix is proven unused by all other selected source; prior
qualified City inventory hash is reproduced. This is source evidence, not a
new City Metal capture or a statement about Tidal rendering.

Run locally from an isolated output directory:

```bash
D=path/to/tidal-health-log-graph
python3 -B "$D/compose.py" REPO OWNER EXACT_HEALTH_SEND_GRAPH NEW_GRAPH HEALTH_RECEIPT NEW_COMPOSE_RECEIPT
python3 -B "$D/check-negatives.py" REPO OWNER EXACT_HEALTH_SEND_GRAPH NEW_GRAPH HEALTH_RECEIPT NEW_COMPOSE_RECEIPT
SWIFTC=swiftc python3 -B "$D/verify-link.py" --check-plan REPO OWNER EXACT_HEALTH_SEND_GRAPH NEW_GRAPH HEALTH_RECEIPT NEW_COMPOSE_RECEIPT NEW_PLAN_DIR
```

The graph must be the exact projected Health/Send candidate, not Build59
Glow, a staged PIN variant, a symlink, nor a directory with extra leaves.
The same proofs are run again before the compiler plan. All 345 source files
were parsed by Swift 6.1.2 on Linux with the exact planned 18 conditionals.
The projected original SDK recipe is retained as a text plan; its intended
execution must use the original SDK helper path as `__file__` so it locates
the correct owner assembly. It prepares the original authenticated owner
manifest, then performs one optimized ARM64 iPhoneOS16 Swift link including
SDK typechecking. Flags include the existing 38/39/41/48 City admission
stages, stock City rendering/light qualification, and Tidal live.

Do NOT run the link or activate this graph pending actual Apple Tidal
visual qualification from run 53180319565. No new Apple link, GPU result,
IPA, signing, product release, endpoint deployment or new product activation
is implied by these source checks. Roll back by selecting the exact original
Health/Send source graph. The original owner trees and release resources are
not modified.
