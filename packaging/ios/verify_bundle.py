"""Check the exact web payload in the generated and final iOS app."""
import hashlib
import pathlib
import sys

def files(root):
    root = pathlib.Path(root).resolve()
    found = {}
    for p in root.rglob("*"):
        if p.is_symlink():
            raise ValueError(f"Unexpected symlink: {p}")
        if p.is_file():
            with p.open("rb") as f:
                found[p.relative_to(root).as_posix()] = hashlib.file_digest(f, "sha256").hexdigest()
    if "index.html" not in found or "sw.js" not in found:
        raise ValueError("Incomplete web payload")
    return found

original, actual = map(files, sys.argv[1:3])
changed = [name for name, digest in original.items() if actual.get(name) != digest]
extra = set(actual) - set(original)
if changed or extra - {"cordova.js", "cordova_plugins.js"} or any((pathlib.Path(sys.argv[2]) / name).stat().st_size != 0 for name in extra):
    raise SystemExit(f"Web assets differed: changed={changed}, unexpected extras={sorted(extra)}")
print(f"Verified {len(original)} original web payload files byte-for-byte; Capacitor shims: {sorted(extra)}")
if len(sys.argv) > 3:
    pathlib.Path(sys.argv[3]).write_text(
        "".join(f"{digest}  {name}\n" for name, digest in sorted(original.items())),
        encoding="utf-8",
    )
