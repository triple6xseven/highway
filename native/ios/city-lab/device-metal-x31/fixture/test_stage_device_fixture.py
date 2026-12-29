#!/usr/bin/env python3
"""Actual staging entrypoint plus isolated archive-member negative controls."""
import hashlib
import io
from pathlib import Path
import shutil
import stat
import sys
import tarfile
import tempfile

import stage_device_fixture as q


def main():
    if len(sys.argv) != 2:
        raise ValueError("provide exact reviewed source tar.gz")
    archive = Path(sys.argv[1]).absolute()
    count = 0

    def rejects(label, action, why):
        nonlocal count
        try:
            action()
        except (ValueError, OSError) as exc:
            if why not in str(exc):
                raise ValueError(f"{label} wrong error: {exc}")
            count += 1
        else:
            raise ValueError("accepted " + label)

    def snapshot(root):
        return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob("*") if p.is_file()}

    with tempfile.TemporaryDirectory() as work:
        work = Path(work)
        def new(label):
            parent = work / label
            parent.mkdir()
            return parent / q.ROOT

        first = new("first")
        second = new("second")
        q.stage(archive, first)
        q.stage(archive, second)
        good = snapshot(first)
        if good != snapshot(second) or len(good) != 32:
            raise ValueError("nondeterministic source fixture")

        rejects("overwrite", lambda: q.stage(archive, first), "new Generated root required")
        if snapshot(first) != good:
            raise ValueError("modified prior fixture")
        sealed = archive.read_bytes()
        for label, payload, expected in [
            ("corrupt-transport", sealed[:-1] + bytes([sealed[-1] ^ 1]), "wrong exact fixture archive"),
            ("partial-transport", sealed[:-1], "wrong regular file"),
        ]:
            bad = work / (label + ".tar.gz")
            bad.write_bytes(payload)
            dst = new(label)
            rejects(label, lambda: q.stage(bad, dst), expected)
            if dst.exists():
                raise ValueError("published rejected transport")
        link = work / "linked.tar.gz"; link.symlink_to(archive)
        dst = new("linked-transport")
        rejects("link transport", lambda: q.stage(link, dst), "Too many levels")
        if dst.exists():
            raise ValueError("published linked transport")

        # Independent transport decoder probes. The exact public entrypoint
        # would reject these before opening the tar; exercise the confined
        # member parser without replacing the real expected receipt.
        attacked = "perspective.json"
        for label, expected in [
            ("traversal", "unexpected archive member"),
            ("unexpected", "unexpected archive member"),
            ("duplicate", "wrong archive member"),
            ("linked", "wrong archive member"),
            ("missing", "missing original fixture members"),
            ("corrupt", "wrong fixture bytes"),
        ]:
            transport = io.BytesIO()
            with tarfile.open(archive, "r:gz") as src, tarfile.open(fileobj=transport, mode="w:gz") as out:
                for m in src:
                    payload = src.extractfile(m).read()
                    header = tarfile.TarInfo(m.name)
                    header.size = len(payload)
                    if m.name == attacked:
                        if label == "missing":
                            continue
                        if label == "traversal":
                            header.name = "../escape"
                        if label == "unexpected":
                            header.name = "foreign.txt"
                        if label == "linked":
                            header.type = tarfile.SYMTYPE
                            header.linkname = "/outside"
                            header.size = 0
                            out.addfile(header)
                            continue
                        if label == "duplicate":
                            out.addfile(header, io.BytesIO(payload))
                        if label == "corrupt":
                            payload = bytes([payload[0] ^ 1]) + payload[1:]
                    out.addfile(header, io.BytesIO(payload))
            root = new("member-" + label)
            root.mkdir()
            rejects(label, lambda: q.unpack_checked(transport.getvalue(), root), expected)
            if (root.parent / "escape").exists():
                raise ValueError("archive wrote outside fixture root")

        # Verify the exact app-resource layout in a synthetic .app directory
        # only; this deliberately does not pretend to be an iPhoneOS product.
        app = work / "LayoutOnly.app"; app.mkdir()
        shutil.copytree(second, app / q.ROOT)
        q.verify_app(app)
        (app / "perspective.json").write_bytes(b"flattened")
        rejects("flattened", lambda: q.verify_app(app), "flattened or duplicate")
        (app / "perspective.json").unlink()
        generated = app / q.ROOT
        p = generated / "perspective.json"
        data = p.read_bytes()
        p.write_bytes(bytes([data[0] ^ 1]) + data[1:])
        rejects("app corrupt", lambda: q.verify_app(app), "wrong fixture bytes")
        p.write_bytes(data)
        p.unlink(); p.symlink_to(first / "perspective.json")
        rejects("app link", lambda: q.verify_app(app), "unexpected fixture file")
        p.unlink(); p.write_bytes(data)
        (generated / "extra").write_bytes(b"extra")
        rejects("app extra", lambda: q.verify_app(app), "unexpected fixture file")
        (generated / "extra").unlink()
        p.unlink()
        rejects("app missing", lambda: q.verify_app(app), "missing fixture member")
        print(f"CITY_X31_FIXTURE_STAGE_TEST_PASS deterministicFiles={len(good)} negativeControls={count} syntheticAppLayoutOnly=true")


if __name__ == "__main__":
    main()
