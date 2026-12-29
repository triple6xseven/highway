#!/usr/bin/env python3
"""Regenerate the full exact actual original source witness and two view mutants."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
GENERATOR = HERE / "generate-advanced-source.mjs"
EXPECTED = json.loads((HERE / "ExpectedAdvancedSource.json").read_bytes())


def build(script, recover, heights, output):
    subprocess.run(["node", script, recover, heights, output], check=True)
    data = output.read_bytes()
    return data, json.loads(data)


def verified(data, decoded):
    if (len(data), hashlib.sha256(data).hexdigest()) != (EXPECTED["witness"]["bytes"], EXPECTED["witness"]["sha256"]):
        raise ValueError("exact original advanced source witness differs")
    for key in ["pin", "tree", "profile", "sourceDigest", "heightSHA256", "sourceDigests", "canonicalSnapshotScriptSHA256", "coverage"]:
        if decoded[key] != EXPECTED[key]:
            raise ValueError("wrong source proof: " + key)


def main():
    if len(sys.argv) not in [3, 4]:
        raise ValueError("provide exact oracle-recover.json, HeightField.r32f [new output file]")
    recover, heights = [Path(p).absolute() for p in sys.argv[1:3]]
    with tempfile.TemporaryDirectory() as work:
        work = Path(work)
        a, good = build(GENERATOR, recover, heights, work / "first.json")
        verified(a,good)
        b, second = build(GENERATOR, recover, heights, work / "second.json")
        verified(b,second)
        if a != b:
            raise ValueError("nondeterministic source witness")
        print("CITY_X32_SOURCE_REPEAT_EXACT bytes=" + str(len(a)), flush=True)
        for tag, old, new in [
            ("lostWarpRackReset", "rack.update(p,dt,reset,true,g.time,stock.radius)",
             "rack.update(p,dt,reset && g.warps===0,true,g.time,stock.radius)"),
            ("alterStockChaseLength", "const cameraLines=between(view,'    const trail=','    const offset=mountainChase')",
             "const cameraLines=between(view,'    const trail=','    const offset=mountainChase').replace('portrait?7.53:6.14','portrait?7.53:6.24')"),
        ]:
            text = GENERATOR.read_text()
            if text.count(old) != 1:
                raise ValueError("mutation target drift")
            # Temporary script sibling preserves import.meta.url and the
            # exact source/pinned witness import roots; no owner file edits.
            fd, script = tempfile.mkstemp(prefix=".x32-mutant-", suffix=".mjs", dir=HERE)
            try:
                with os.fdopen(fd, "w") as f:
                    f.write(text.replace(old,new))
                data, mutant = build(Path(script), recover, heights, work / (tag + ".json"))
            finally:
                Path(script).unlink()
            # A compile or fixture setup failure never counts. All actual
            # committed source ticks, input cuts and row identities survive.
            for key in ["actualTicks", "actualRecoveries", "blocked", "rows", "poseRows", "reset"]:
                if mutant["coverage"][key] != good["coverage"][key]:
                    raise ValueError("wrong mutant source replay: " + key)
            try:
                verified(data, mutant)
            except ValueError as exc:
                if str(exc) != "exact original advanced source witness differs":
                    raise
            else:
                raise ValueError("undetected original source render mutation")
            different = False
            for t, m in zip(good["traces"], mutant["traces"], strict=True):
                if t["name"] != m["name"]:
                    raise ValueError("wrong mutated trace")
                for x,y in zip(t["rows"],m["rows"],strict=True):
                    for key in ["tick", "warp", "phase", "supported"]:
                        if x[key] != y[key]:
                            raise ValueError("changed actual tick/cut identity")
                    if not x["supported"]:
                        continue
                    if tag == "lostWarpRackReset":
                        if x["phase"] == "afterRecover" and x["pose"]["matrices"] != y["pose"]["matrices"]:
                            different = True
                    elif x["camera"]["clip"] != y["camera"]["clip"]:
                        different = True
            if not different:
                raise ValueError("no intended actual source matrix difference")
            print("CITY_X32_SOURCE_MUTANT_RED", tag, "actual original matrix mismatch", flush=True)
        if len(sys.argv) == 4:
            with Path(sys.argv[3]).open("xb") as f:
                f.write(a)


if __name__ == "__main__":
    main()
