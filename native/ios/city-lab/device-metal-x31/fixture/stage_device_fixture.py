#!/usr/bin/env python3
"""Stage and verify the exact original X30 offscreen input in an iPhoneOS app build."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import stat
import tarfile
import tempfile

HERE = Path(__file__).resolve().parent
RECEIPT = HERE / "fixture-manifest.json"
RECEIPT_BYTES = 6032
RECEIPT_SHA256 = "f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405"
ARCHIVE_BYTES = 2404006
ARCHIVE_SHA256 = "e322cd058eba99da77efa2544ba5ca86b6b200b4bc2af0525072359c23895725"
TOTAL_BYTES = 11277206
ROOT = "Generated"


def need(ok, what):
    if not ok:
        raise ValueError(what)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def regular(path, count):
    # Reject symlinks, directories and special files. No unbounded read or
    # dependence on a previous stat of some different path.
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        info = os.fstat(f.fileno())
        need(stat.S_ISREG(info.st_mode) and info.st_size == count, "wrong regular file: " + str(path))
        data = f.read(count + 1)
        need(len(data) == count, "wrong size: " + str(path))
        return data


def seal_manifest():
    data = regular(RECEIPT, RECEIPT_BYTES)
    need(digest(data) == RECEIPT_SHA256, "wrong exact reviewed manifest")
    m = json.loads(data)
    need(m["source"] == "5d41369275626990abbf399d1ba007d9dbe117d7" and
         m["tree"] == "88faaf8dede27e13b230ab3d91099f5150956c21" and
         m["kind"] == "original-source-isolated-offscreen-qualification-input" and
         m["qualification"] == "host only; no GPU or app or IPA", "foreign source receipt")
    files = m["files"]
    need(len(files) == 31 and RECEIPT.name not in files, "wrong fixture inventory")
    files[RECEIPT.name] = {"bytes": len(data), "sha256": RECEIPT_SHA256}
    for path, row in files.items():
        parts = path.split("/")
        need(all(p and p not in (".", "..") for p in parts) and len(parts) <= 5 and
             parts[0] in ("CityComposedVisualAssetsV1", "CityPracticeAdvancedAssetsV1",
                          "perspective.json", RECEIPT.name) and 0 < row["bytes"] <= 4194304,
             "unsafe reviewed fixture path: " + path)
    need(sum(f["bytes"] for f in files.values()) == TOTAL_BYTES, "wrong fixture byte budget")
    return files


def check_bytes(data, row, name):
    need(len(data) == row["bytes"] and digest(data) == row["sha256"], "wrong fixture bytes: " + name)
    return data


def verify(root):
    root = Path(root)
    need(root.name == ROOT and stat.S_ISDIR(root.lstat().st_mode), "wrong Generated root")
    files = seal_manifest()
    dirs = {str(d) for n in files for d in Path(n).parents if str(d) != "."}
    seen = set()
    for path in root.rglob("*"):
        rel = path.relative_to(root).as_posix()
        mode = path.lstat().st_mode
        if stat.S_ISDIR(mode):
            need(rel in dirs, "unexpected fixture directory: " + rel)
        else:
            need(stat.S_ISREG(mode) and rel in files, "unexpected fixture file: " + rel)
            row = files[rel]
            check_bytes(regular(path, row["bytes"]), row, rel)
        seen.add(rel)
    need(seen == set(files) | dirs, "missing fixture member or directory")


def unpack_checked(transport, root):
    """Only invoked by stage after the exact transport seal passes.

    Kept separate so tests can prove member/path checks independently.
    Never use a tar extraction path or permit an unknown member.
    """
    files = seal_manifest()
    seen = set()
    with tarfile.open(fileobj=io.BytesIO(transport), mode="r:gz") as archive:
        for member in archive:
            name = member.name
            need(name in files, "unexpected archive member: " + name)
            row = files[name]
            need(name not in seen and member.isfile() and member.size == row["bytes"],
                 "wrong archive member: " + name)
            stream = archive.extractfile(member)
            need(stream is not None, "missing archive stream")
            with stream:
                data = check_bytes(stream.read(row["bytes"] + 1), row, name)
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open("xb") as out:
                out.write(data)
            seen.add(name)
    need(seen == set(files), "missing original fixture members")


def stage(transport, destination):
    destination = Path(destination)
    need(destination.name == ROOT and not destination.exists() and not destination.is_symlink(),
         "new Generated root required")
    sealed = regular(Path(transport), ARCHIVE_BYTES)
    need(digest(sealed) == ARCHIVE_SHA256, "wrong exact fixture archive")
    with tempfile.TemporaryDirectory(prefix=".city-x31-", dir=destination.parent) as temp:
        prepared = Path(temp) / ROOT
        prepared.mkdir()
        unpack_checked(sealed, prepared)
        verify(prepared)
        need(not destination.exists() and not destination.is_symlink(), "destination appeared")
        os.rename(prepared, destination)


def verify_app(app):
    app = Path(app)
    need(app.suffix == ".app" and stat.S_ISDIR(app.lstat().st_mode), "flat iPhoneOS .app required")
    verify(app / ROOT)
    # Copy a folder reference, not 32 flattened build resources. Detect
    # an accidental duplicate copy in the flat .app resource root.
    files = seal_manifest()
    top = {n.split("/")[0] for n in files}
    top.update(Path(n).name for n in files)
    need(not top.intersection(p.name for p in app.iterdir()), "flattened or duplicate fixture in app")
    # App identity, executable, icon and three Metal libraries are
    # independently verified by the project/package build owners.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    s = sub.add_parser("stage")
    s.add_argument("archive")
    s.add_argument("generated")
    v = sub.add_parser("verify")
    v.add_argument("generated")
    a = sub.add_parser("verify-app")
    a.add_argument("app")
    args = parser.parse_args()
    if args.action == "stage":
        stage(args.archive, args.generated)
    elif args.action == "verify":
        verify(args.generated)
    else:
        verify_app(args.app)
    print(f"CITY_X31_FIXTURE_EXACT_PASS mode={args.action} files=32 bytes={TOTAL_BYTES} noRuntimeExtraction=true")


if __name__ == "__main__":
    main()
