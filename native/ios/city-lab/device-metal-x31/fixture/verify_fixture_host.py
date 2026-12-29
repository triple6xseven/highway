#!/usr/bin/env python3
"""Real composed original readers on host; no GPU or app qualification."""
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
LAB = HERE.parents[1]
sys.dont_write_bytecode = True


def sources():
    path = LAB / "frame/x30-composition-qualification/verify-perspective-scene.py"
    spec = importlib.util.spec_from_file_location("x30sources", path)
    q = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(q)
    fs = q.sources(False)
    if fs[-1].name != "PerspectiveSceneChecks.swift":
        raise ValueError("unexpected X30 source main")
    return fs[:-1]


def main():
    if len(sys.argv) != 2:
        raise ValueError("provide exact Generated directory")
    root = Path(sys.argv[1]).absolute()
    subprocess.run([sys.executable, HERE / "stage_device_fixture.py", "verify", root], check=True)
    definitions = ["HIGHWAY_ASSET_CONTRACT_HOST_ONLY", "HIGHWAY_PALM_PACK_HOST_ONLY", "HIGHWAY_CITY_TERRAIN_HOST_ONLY",
                   "HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY", "HIGHWAY_STOCK_TERRAIN_HOST_ONLY", "HIGHWAY_CITY_STAGE_HOST_ONLY",
                   "HIGHWAY_CITY_CHASE_VIEW", "HIGHWAY_CITY_CHASE_HOST_ONLY"]
    flags = [x for d in definitions for x in ("-D", d)]
    swiftc = os.environ.get("SWIFTC", "swiftc")
    src = HERE / "CityX31DeviceFixture.swift"
    files = sources()
    with tempfile.TemporaryDirectory() as work:
        work = Path(work)
        exe = work / "checks"
        def compile_one(owner):
            subprocess.run([swiftc, "-Onone", "-whole-module-optimization", "-swift-version", "5", "-parse-as-library",
                            "-module-cache-path", work / "cache", *flags, *files,
                            owner, HERE / "FixtureHostChecks.swift", "-o", exe], check=True)
        subprocess.run([swiftc, "--version"], check=True)
        compile_one(src)
        subprocess.run([exe, root], check=True)
        text = src.read_text()
        old = 'guard CityArchiveDigest.hex(data) == sha else { throw Failure.source(name) }'
        replacement = 'guard name == "perspective.json" || CityArchiveDigest.hex(data) == sha else { throw Failure.source(name) }'
        if text.count(old) != 1:
            raise ValueError("mutant target drift")
        variant = work / "bad.swift"; variant.write_text(text.replace(old,replacement))
        compile_one(variant)
        r = subprocess.run([exe, root], capture_output=True, text=True)
        if r.returncode != 1 or "CITY_X31_FIXTURE_FAIL: accepted corrupt perspective.json" not in r.stderr:
            raise ValueError("wrong mutant failure: " + r.stderr + r.stdout)
        print("CITY_X31_FIXTURE_HOST_MUTANT_RED skippedPerspectiveSeal", flush=True)


if __name__ == "__main__":
    main()
