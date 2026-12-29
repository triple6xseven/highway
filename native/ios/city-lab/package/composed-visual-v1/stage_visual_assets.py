#!/usr/bin/env python3
"""Stage only the original sealed visual owners; never export a game or IPA."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
RECEIPT = HERE / "CityComposedVisualManifest.json"
ROOT = "CityComposedVisualAssetsV1"
LAB = HERE.parents[1]
EXPECTED = json.loads(RECEIPT.read_bytes())
ROWS = {entry["path"]: entry for entry in EXPECTED["files"]}


def ensure(ok, why):
    if not ok:
        raise ValueError(why)


def check_reviewed_sources():
    # Detect drift against the original owner receipts; never regenerate our
    # expected manifest from a supplied fixture or a newer renderer branch.
    def check(path, n, digest):
        row = ROWS[path]
        ensure((row["bytes"], row["sha256"]) == (n, digest), "source receipt drift: " + path)
    def check_file(path, source):
        data = source.read_bytes()
        check(path, len(data), hashlib.sha256(data).hexdigest())
        return json.loads(data)
    legacy = json.loads((LAB / "package/CityPracticeAssets.json").read_bytes())
    for r in legacy["files"]:
        check("CityPracticeAssets/" + r["path"], r["bytes"], r["sha256"])
    context = check_file("CityTerrainVisualContextV1/TerrainVisualContextManifest.json",
                         LAB / "frame/terrain/visual-context-v1/ExpectedManifest.json")
    for r in context["files"]:
        check("CityTerrainVisualContextV1/" + r["name"], r["bytes"], r["sha256"])
    street = check_file("StreetMeshes/street-mesh-catalog.v1.json",
                        LAB / "world/vehicle-street-mesh-qualification/street-mesh-catalog.v1.json")
    for name, kind in [("StreetMeshes.native.bin", "geometry"), ("StreetMaterial.source.bin", "material")]:
        r = street[kind]
        check("StreetMeshes/" + name, r["byteCount"], r["sha256"])
    check_file("StreetAdvertAtlas/street-atlas.v1.json",
               LAB / "world/street-advert-texture/street-atlas.v1.json")
    check("StreetAdvertAtlas/StreetAdverts.rgba8", 2796204,
          "693f2fc9a76a24571bcd6dc91a64e9260a694bffbddf911b26aa16e358b6bbe9")
    check("MovingTraffic/moving-mesh.bin", 21276,
          "a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe")
    license_bytes = (LAB.parents[2] / "LICENSE").read_bytes()
    check("LICENSE", len(license_bytes), hashlib.sha256(license_bytes).hexdigest())
    check("V8-LICENSE.txt", 3613, "78525c0d6f30a84a8f349cf11bdd11c9c0bd9df87c7cbfa1cf51b3dd1af1ad5b")


def checked(data, row):
    ensure(len(data) == row["bytes"], "wrong size: " + row["path"])
    ensure(hashlib.sha256(data).hexdigest() == row["sha256"], "wrong digest: " + row["path"])
    return data


def regular(path, count):
    info = path.lstat()
    ensure(stat.S_ISREG(info.st_mode) and info.st_size == count, "wrong regular file: " + str(path))
    with path.open("rb") as f:
        return f.read(count + 1)


def verify(root):
    root = Path(root)
    ensure(root.name == ROOT and stat.S_ISDIR(root.lstat().st_mode), "wrong root")
    names = set(ROWS) | {RECEIPT.name}
    dirs = {str(d) for n in names for d in Path(n).parents if str(d) != "."}
    observed = set()
    for path in root.rglob("*"):
        rel = path.relative_to(root).as_posix()
        mode = path.lstat().st_mode
        ensure((stat.S_ISDIR(mode) and rel in dirs) or (stat.S_ISREG(mode) and rel in names), "unexpected entry: " + rel)
        observed.add(rel)
    ensure(observed == names | dirs, "missing composed assets")
    ensure(regular(root / RECEIPT.name, RECEIPT.stat().st_size) == RECEIPT.read_bytes(), "foreign composition receipt")
    for path, row in ROWS.items():
        checked(regular(root / path, row["bytes"]), row)


def stage(archive, street, destination):
    destination = Path(destination)
    ensure(destination.name == ROOT and not destination.exists() and not destination.is_symlink(), "new composed root required")
    street = Path(street)
    ensure(stat.S_ISDIR(street.lstat().st_mode), "regular street source directory required")
    ensure(set(p.name for p in street.iterdir()) == {r["input"] for p, r in ROWS.items() if p.startswith("StreetMeshes/")}, "wrong street source inventory")
    # Read only exact named files and original license notices from the
    # already-produced qualification archive. Never extract paths supplied
    # by its members; unrelated CPU/reference files are not included.
    required = {r["input"]: r for p, r in ROWS.items() if not p.startswith("StreetMeshes/")}
    with tempfile.TemporaryDirectory(prefix=".visual-compose-", dir=destination.parent) as tmp:
        root = Path(tmp) / ROOT
        root.mkdir()
        seen = set()
        with tarfile.open(archive, "r:gz") as tf:
            for member in tf:
                if member.name not in required:
                    continue
                row = required[member.name]
                ensure(member.name not in seen and member.isfile() and member.size == row["bytes"], "wrong archive member: " + member.name)
                stream = tf.extractfile(member)
                ensure(stream is not None, "missing archive stream")
                with stream:
                    data = checked(stream.read(row["bytes"] + 1), row)
                out = root / row["path"]
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                seen.add(member.name)
        ensure(seen == set(required), "missing original assets")
        for path, row in ROWS.items():
            if path.startswith("StreetMeshes/"):
                out = root / path
                out.parent.mkdir(parents=True, exist_ok=True)
                out.write_bytes(checked(regular(street / row["input"], row["bytes"]), row))
        (root / RECEIPT.name).write_bytes(RECEIPT.read_bytes())
        verify(root)
        ensure(not destination.exists() and not destination.is_symlink(), "destination appeared")
        os.rename(root, destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="mode", required=True)
    s = sub.add_parser("stage")
    s.add_argument("archive")
    s.add_argument("street")
    s.add_argument("destination")
    v = sub.add_parser("verify")
    v.add_argument("root")
    a = parser.parse_args()
    ensure(sum(r["bytes"] for r in ROWS.values()) == EXPECTED["payloadBytes"], "wrong review receipt")
    check_reviewed_sources()
    if a.mode == "stage":
        stage(a.archive, a.street, a.destination)
    else:
        verify(a.root)
    print(f"CITY_COMPOSED_VISUAL_SOURCE_PASS mode={a.mode} files={len(ROWS)} bytes={EXPECTED['payloadBytes']} activation=false")


if __name__ == "__main__":
    main()
