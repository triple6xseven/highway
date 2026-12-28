#!/usr/bin/env python3
"""Stage two pinned physical-source files for the inactive advanced City lane.

The original 14-file visual package is a different owner. No app, profile,
route, renderer, or shipping build is activated by this build helper.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import stat
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
WORLD = HERE.parents[1] / "world"
MANIFEST = json.loads((HERE / "CityPracticeAdvancedAssetsV1.json").read_text())
PIN = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
TREE = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
PROFILE = "v24.24.0 linux x64 13.6.233.17-node.66"
ROOT_NAME = "CityPracticeAdvancedAssetsV1"
EXPECTED = {"terrain-west.json", "traffic-registry.json"}
FILES = {row["path"]: row for row in MANIFEST["files"]}

def need(ok, message):
    if not ok:
        raise ValueError(message)

need(MANIFEST["schema"] == 1 and MANIFEST["rootName"] == ROOT_NAME
     and MANIFEST["sourceRevision"] == PIN and MANIFEST["sourceTree"] == TREE
     and MANIFEST["canonicalProducer"] == PROFILE
     and len(MANIFEST["files"]) == len(EXPECTED) and set(FILES) == EXPECTED,
     "wrong fixed advanced resource manifest")

def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

def regular(path):
    need(stat.S_ISREG(path.lstat().st_mode), "nonregular resource: " + path.name)

def sealed(path, row):
    regular(path)
    need(path.stat().st_size == row["bytes"], "wrong resource size: " + path.name)
    need(digest(path) == row["sha256"], "resource SHA mismatch: " + path.name)

def verify(root):
    root = Path(root)
    need(root.name == ROOT_NAME and not root.is_symlink() and root.is_dir(), "wrong advanced resource root")
    # Flat fixed membership, including hidden entries; no tapes, visual
    # duplicate, extra directory, or caller-selected names.
    need({p.name for p in root.iterdir()} == EXPECTED, "advanced resource path layout differs from fixed package")
    for name in sorted(EXPECTED):
        sealed(root / name, FILES[name])
        data = json.loads((root / name).read_bytes())
        need(data["sourceRevision"] == PIN and data["sourceTree"] == TREE, "advanced resource source mismatch: " + name)
        if name == "terrain-west.json":
            need(data["schema"] == 2 and [tile["id"] for tile in data["tiles"]] == MANIFEST["physicalTileIDs"],
                 "wrong physical archive identity")
        else:
            need(data["schema"] == 1 and len(data["fleet"]) == 288 and len(data["parked"]) == 63 and len(data["slots"]) == 10,
                 "wrong source registry identity")
    size = sum(row["bytes"] for row in FILES.values())
    need(size == MANIFEST["payloadBytes"] == 194584, "wrong advanced resource payload size")
    return size

def verify_producer_sources():
    # Preparation proves the exact original JS source tree, all actual
    # generator inputs and the existing four-tile visual-world identity.
    need(subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", PIN + ":src"], text=True).strip() == TREE,
         "original City source tree mismatch")
    for row in MANIFEST["generatorInputs"]:
        path = ROOT / row["path"]
        regular(path)
        need(digest(path) == row["sha256"], "generator input SHA mismatch: " + row["path"])
    legacy = MANIFEST["legacyVisualWorld"]
    sealed(ROOT / legacy["source"], legacy)
    expected = {}
    for line in (WORLD / "platform-qualification/canonical-sha256.txt").read_text().splitlines():
        sha, size, name = line.split("  ")
        if name in EXPECTED:
            need(name not in expected, "duplicate canonical asset lock")
            expected[name] = (sha, int(size))
    need(expected == {name: (row["sha256"], row["bytes"]) for name, row in FILES.items()},
         "advanced asset locks differ from X25 canonical source")

def prepare(destination):
    destination = Path(destination)
    need(destination.name == ROOT_NAME and not destination.exists() and not destination.is_symlink(),
         "destination must be a new advanced resource directory")
    need(destination.parent.is_dir(), "destination parent missing")
    need(platform.system() == "Linux" and platform.machine() == "x86_64", "requires actual canonical Linux x86_64 producer")
    profile = subprocess.check_output(["node", "-p", 'process.version+" "+process.platform+" "+process.arch+" "+process.versions.v8'], text=True).strip()
    need(profile == PROFILE, "requires exact canonical Node/V8 producer")
    verify_producer_sources()
    # Existing owner derives original data from pinned Git objects. Its
    # direct component tape is transient and deliberately outside the output.
    with tempfile.TemporaryDirectory(prefix=".city-advanced-source-", dir=destination.parent) as tmp:
        tmp = Path(tmp)
        stage = tmp / ROOT_NAME
        stage.mkdir()
        subprocess.run(["node", str(WORLD / "west-qualification/tests/export-west-archive.mjs"),
                        str(stage / "terrain-west.json")], check=True, cwd=ROOT)
        subprocess.run(["node", str(WORLD / "vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs"),
                        str(stage / "traffic-registry.json"), str(tmp / "traffic-component.json")], check=True, cwd=ROOT)
        size = verify(stage)
        need(not destination.exists() and not destination.is_symlink(), "advanced destination appeared during preparation")
        os.rename(stage, destination)
        return size

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["prepare", "verify"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    size = prepare(args.path) if args.mode == "prepare" else verify(args.path)
    print(f"CITY_ADVANCED_PHYSICAL_ASSETS_V1_PASS mode={args.mode} files=2 bytes={size} pin={PIN} scope=qualifiedWest no visual or app activation")

if __name__ == "__main__":
    main()
