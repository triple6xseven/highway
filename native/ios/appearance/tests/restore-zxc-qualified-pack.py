"""Rehydrate the exact host-qualified native artifact without re-exporting.
The same source run supplies the receipt, catalog and native binaries.
The pinned source seed supplies its pre-existing stock assets. Reject an
incomplete artifact, any unlisted file, or any mismatch before real Metal.
"""
import hashlib
import json
import pathlib
import shutil
import sys

repo, seed_path, artifact, output = map(pathlib.Path, sys.argv[1:])
seed = json.loads(seed_path.read_bytes())
receipt_path = artifact / "native-receipt.json"
receipt = json.loads(receipt_path.read_bytes())
assert receipt["schemaVersion"] == 1 and len(receipt["rows"]) == 44
assert receipt["layoutID"] == 0x5A584301

def relative(value):
    p = pathlib.PurePosixPath(value)
    assert value == str(p) and not p.is_absolute() and ".." not in p.parts
    assert "\\" not in value and value
    return p

def copy_verified(src, dst, meta):
    assert src.is_file() and not src.is_symlink()
    raw = src.read_bytes()
    assert len(raw) == meta["bytes"] and hashlib.sha256(raw).hexdigest() == meta["sha256"]
    assert not dst.exists()
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(raw)

assert not output.exists()
output.mkdir(parents=True)
shutil.copyfile(receipt_path, output / "native-receipt.json")
seed_artifacts = {x["id"]: x for x in seed["artifacts"]}
for revision in ("a", "b"):
    src_root = artifact / "native" / revision
    dst_root = output / revision
    manifest = json.loads((src_root / "catalog.json").read_bytes())
    rows = {r["artifactID"]: r for r in receipt["rows"] if r["version"] == revision}
    assert len(rows) == 22
    assert len(manifest["artifacts"]) == len(seed_artifacts) + len(rows)
    expected_files = {"catalog.json"}
    for meta in manifest["artifacts"]:
        path = relative(meta["packagePath"])
        if meta["id"] in seed_artifacts:
            expected = seed_artifacts[meta["id"]]
            assert meta == expected
            copy_verified(repo / relative(expected["originPath"]), dst_root / path, expected)
        else:
            row = rows.pop(meta["id"])
            assert meta["format"] == "native-mesh-v1" and meta["sha256"] == row["packSHA256"]
            assert meta["bytes"] == row["bytes"]
            expected_files.add(str(path))
            copy_verified(src_root / path, dst_root / path, meta)
    assert not rows
    actual_files = {str(p.relative_to(src_root)) for p in src_root.rglob("*") if p.is_file()}
    assert actual_files == expected_files
    shutil.copyfile(src_root / "catalog.json", dst_root / "catalog.json")
print("ZXC_QUALIFIED_PACK_RESTORED 44 accessory payloads plus exact pinned stock resources")
