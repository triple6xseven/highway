#!/usr/bin/env python3
"""Exercise the actual staging API with identical original inputs and mutations."""
import hashlib
import io
from pathlib import Path
import shutil
import sys
import tarfile
import tempfile

import stage_visual_assets as stage

def main():
    if len(sys.argv) != 3:
        raise ValueError("provide exact X29 fixture archive and original checked StreetMeshes directory")
    archive, streets = map(Path, sys.argv[1:])
    required = {r["input"] for p, r in stage.ROWS.items() if not p.startswith("StreetMeshes/")}
    def snapshot(root):
        return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob("*") if p.is_file()}
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        def destination(label):
            parent = tmp / label
            parent.mkdir()
            return parent / stage.ROOT
        good = destination("good")
        reverse = destination("again")
        stage.stage(archive, streets, good)
        stage.stage(archive, streets, reverse)
        old = snapshot(good)
        if old != snapshot(reverse):
            raise ValueError("nondeterministic package bytes")
        negatives = 0
        def rejects(label, action, marker, dest):
            nonlocal negatives
            try:
                action()
            except ValueError as exc:
                if marker not in str(exc):
                    raise ValueError(f"{label} wrong error: {exc}")
                if dest.exists() or dest.is_symlink():
                    raise ValueError(f"{label} published partial package")
                negatives += 1
                return
            raise ValueError("accepted " + label)
        target = "MovingTraffic/moving-mesh.bin"
        input_name = stage.ROWS[target]["input"]
        # Real selected source bytes are retained. The transport fixture
        # deliberately changes the indicated member, not the owner hashes.
        for mode, marker in [
            ("missing", "missing original assets"), ("duplicate", "wrong archive member"),
            ("linked", "wrong archive member"), ("corrupt", "wrong digest"),
        ]:
            mutant = tmp / (mode + ".tar.gz")
            with tarfile.open(archive, "r:gz") as src, tarfile.open(mutant, "w:gz") as out:
                for m in src:
                    if m.name not in required:
                        continue
                    payload = src.extractfile(m).read()
                    header = tarfile.TarInfo(m.name)
                    header.size = len(payload)
                    if m.name == input_name:
                        if mode == "missing":
                            continue
                        if mode == "linked":
                            header.type = tarfile.SYMTYPE
                            header.linkname = "foreign"
                            header.size = 0
                            out.addfile(header)
                            continue
                        if mode == "duplicate":
                            out.addfile(header, io.BytesIO(payload))
                        if mode == "corrupt":
                            payload = bytes([payload[0] ^ 16]) + payload[1:]
                    out.addfile(header, io.BytesIO(payload))
            dst = destination(mode)
            rejects(mode, lambda: stage.stage(mutant, streets, dst), marker, dst)
        street = tmp / "bad-street"
        shutil.copytree(streets, street)
        file = street / "StreetMeshes.native.bin"
        payload = file.read_bytes(); file.write_bytes(bytes([payload[0] ^ 1]) + payload[1:])
        dst = destination("street-corrupt")
        rejects("street corrupt", lambda: stage.stage(archive, street, dst), "wrong digest", dst)
        try:
            stage.stage(archive, streets, good)
        except ValueError as exc:
            if "new composed root required" not in str(exc) or snapshot(good) != old:
                raise
            negatives += 1
        else:
            raise ValueError("overwrote prior package")
        print(f"CITY_COMPOSED_VISUAL_STAGE_PASS identicalFiles={len(old)} negatives={negatives}")

if __name__ == "__main__":
    main()
