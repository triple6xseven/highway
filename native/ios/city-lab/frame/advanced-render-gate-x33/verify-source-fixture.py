#!/usr/bin/env python3
"""Authenticate the exact original Three source witness and join its real camera/pose.
No regenerated/reduced fixtures are silently accepted; no production frame authority.
"""
import argparse
import hashlib
import json
from pathlib import Path

PINS = {
    "order.json": "0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1",
    "advanced-source.json": "af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e",
}
REVISION = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
TREE = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"


def require(condition, description):
    if not condition:
        raise ValueError(description)


def load(path):
    payload = path.read_bytes()
    require(hashlib.sha256(payload).hexdigest() == PINS[path.name], f"unsealed source witness: {path.name}")
    result = json.loads(payload)
    require(result["pin"] == REVISION and result["tree"] == TREE, "source pin/tree")
    return result


def rank(name):
    if name == "player.body":
        return -2
    if name == "player.wheels":
        return -1
    if name.startswith("street."):
        return 0
    if name in ("traffic.sedan", "traffic.truck"):
        return 1
    if name in tuple(f"terrain.{i}" for i in range(8)):
        return 2 if int(name[-1]) < 4 else 3
    if name == "sky":
        return 90
    raise ValueError(f"unknown source draw: {name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture_directory", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    o = load(args.fixture_directory / "order.json")
    a = load(args.fixture_directory / "advanced-source.json")
    require(o["coverage"]["actualRows"] == 3080 and o["coverage"]["ties"] == 0, "source row coverage")
    require(o["geometry"]["mobileLive"]["optic"]["vertices"] == 919, "full optical geometry not native subset")
    require(o["glow"]["vertices"] == 2497, "full Points geometry not selection subset")
    expected = {
        # side, renderOrder, transparent, writeDepth, blend
        "player.body": (2, -2, False, True, 1),
        "player.wheels": (2, -1, False, True, 1),
        "player.optics": (0, 0, True, False, 5),
        "sky": (1, 90, False, False, 1),
        "street.glow": (0, 0, True, False, 2),
        "street.opaque": (2, 0, False, True, 1),
        "traffic.moving": (2, 0, False, True, 1),
        "terrain.inner": (0, 1, False, True, 1),
        "terrain.outer": (0, 2, False, True, 1),
    }
    require(set(expected) == set(o["materials"]), "all scoped Three material lanes required")
    for name, state in expected.items():
        m = o["materials"][name]
        require(tuple(m[k] for k in ("side", "renderOrder", "transparent", "depthWrite", "blending")) == state,
                f"source depth/cull/order state: {name}")
        require(m["depthFunc"] == 3 and m["depthTest"] and m["colorWrite"], f"source LEQUAL: {name}")
    m = o["materials"]["player.optics"]
    require(m["blendSrc"] == 201 and m["blendDst"] == 205 and m["blendEquation"] == 100,
            "original custom premultiplied shader blend")
    rows = [(t["name"], r) for t in a["traces"] for r in t["rows"] if r["supported"]]
    require(len(rows) == len(o["rows"]) == 3080, "all exact supported source rows")
    merged = []
    orders = {"glowThenOptics": 0, "opticsThenGlow": 0}
    for (name, r), witness in zip(rows, o["rows"]):
        keys = ("tick", "warp", "phase", "actionIndex")
        require(name == witness["trace"] and all(r[k] == witness[k] for k in keys), "source row identity mismatch")
        ordered = witness["opaque"]
        ranks = [rank(x) for x in ordered]
        require(ordered[:2] == ["player.body", "player.wheels"] and ordered[-1] == "sky" and
                len(ordered) == len(set(ordered)) and ranks == sorted(ranks),
                f"actual source render order: {name}/{r['tick']}")
        require(witness["excludedSkyOrOtherTransparent"] == 0, "unsupported transparent objects in scoped witness")
        orders[witness["order"]] += 1
        merged.append(dict(trace=name, tick=r["tick"], clip=r["camera"]["glClip"], model=r["pose"]["matrices"][1],
                           glowZ=witness["glowZ"], opticsZ=witness["opticsZ"], order=witness["order"]))
    require(orders == {"glowThenOptics": 1814, "opticsThenGlow": 1266}, "both original orders")
    args.output.write_text(json.dumps({
        "rows": merged,
        "glow": {k: o["glow"][k] for k in ("center", "radius", "positionSHA256")},
        "optics": {k: o["geometry"]["mobileLive"]["optic"][k] for k in ("center", "radius", "positionSHA256")},
    }, separators=(",", ":"), allow_nan=False))
    print("X33_AUTHENTICATED_SOURCE_PASS 3080 complete original scoped opaque sequences, exact depth/cull/blend and full-sphere identities")


if __name__ == "__main__":
    main()
