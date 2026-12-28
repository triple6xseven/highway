#!/usr/bin/env python3
"""Build/check the fixed native City resource folder; never activates an app."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
MANIFEST = HERE / "CityPracticeAssets.json"
EXPECTED = json.loads(MANIFEST.read_text())
FILES = {row["path"]: row for row in EXPECTED["files"]}

def reject(message):
    raise ValueError(message)

def check_file(path, row):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size != row["bytes"]:
        reject(f"nonregular or wrong-size resource: {row['path']}")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != row["sha256"]:
        reject(f"resource SHA mismatch: {row['path']}")

def verify(root):
    root = Path(root)
    if root.name != EXPECTED["rootName"] or root.is_symlink() or not root.is_dir():
        reject("wrong City resource root")
    descendants = set()
    actual_dirs = set()
    for path in root.rglob("*"):
        rel = path.relative_to(root).as_posix()
        info = path.lstat()
        if stat.S_ISDIR(info.st_mode):
            actual_dirs.add(rel)
        elif stat.S_ISREG(info.st_mode):
            descendants.add(rel)
        else:
            reject(f"nonregular resource: {rel}")
    expected_dirs = {str(parent) for rel in FILES for parent in Path(rel).parents if str(parent) != "."}
    if descendants != set(FILES) or actual_dirs != expected_dirs:
        reject("resource path layout differs from fixed package")
    for rel, row in FILES.items():
        check_file(root / rel, row)
    return sum(row["bytes"] for row in FILES.values())

def prepare(destination):
    destination = Path(destination)
    if destination.name != EXPECTED["rootName"] or destination.exists() or destination.is_symlink():
        reject("destination must be a new CityPracticeAssets directory")
    if not destination.parent.is_dir():
        reject("destination parent does not exist")
    source_commit = subprocess.check_output(["git", "-C", str(ROOT), "rev-parse", EXPECTED["sourceRevision"] + ":src"], text=True).strip()
    if source_commit != EXPECTED["sourceTree"]:
        reject("original source tree mismatch")
    with tempfile.TemporaryDirectory(prefix=".city-assets-", dir=destination.parent) as temp:
        temp = Path(temp)
        candidate = temp / EXPECTED["rootName"]
        candidate.mkdir()
        textures = temp / "generated"
        subprocess.run(["node", str(ROOT / "native/ios/city-lab/frame/terrain/metal/tests/stock-source-oracle.mjs"), str(textures), str(temp / "source-probes.json")], check=True, cwd=ROOT)
        for rel, row in FILES.items():
            src = ROOT / row["source"] if "source" in row else textures / (row["sourceTexture"] + ".bin")
            check_file(src, row)
            out = candidate / rel
            out.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, out)
        total = verify(candidate)
        if destination.exists() or destination.is_symlink():
            reject("destination appeared during build")
        os.rename(candidate, destination)
        return total

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["prepare", "verify"])
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    assert len(FILES) == len(EXPECTED["files"])
    total = prepare(args.path) if args.mode == "prepare" else verify(args.path)
    if total != EXPECTED["payloadBytes"]:
        reject("package byte count differs from source manifest")
    print(f"CITY_PRACTICE_ASSETS_PASS mode={args.mode} files={len(FILES)} bytes={total} source={EXPECTED['sourceRevision']} no fixture tapes or media")

if __name__ == "__main__":
    main()
