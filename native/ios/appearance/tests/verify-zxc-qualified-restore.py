"""Exercise the actual cross-job handoff before publishing the artifact."""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

repo, seed, artifact = map(pathlib.Path, sys.argv[1:])
script = pathlib.Path(__file__).with_name("restore-zxc-qualified-pack.py")
with tempfile.TemporaryDirectory(prefix="zxc-restore-check-") as work:
    root = pathlib.Path(work)
    temporary = root / "artifact"
    shutil.copytree(artifact, temporary)
    def run(name, accepted):
        result = subprocess.run([sys.executable, str(script), str(repo), str(seed),
                                 str(temporary), str(root / name)], capture_output=True, text=True)
        if (result.returncode == 0) != accepted:
            raise RuntimeError(f"restore negative/positive mismatch {name}: {result.stdout} {result.stderr}")
    run("positive", True)
    manifest = json.loads((temporary / "native/a/catalog.json").read_bytes())
    entry = next(a for a in manifest["artifacts"] if a["id"] == "zxc.front.part-4")
    payload = temporary / "native/a" / entry["packagePath"]
    original = payload.read_bytes()
    payload.write_bytes(bytes([original[0] ^ 1]) + original[1:])
    run("tampered", False)
    payload.unlink()
    run("missing", False)
    payload.write_bytes(original)
    (payload.parent / "unexpected.bin").write_bytes(b"unexpected")
    run("extra", False)
print("ZXC_QUALIFIED_RESTORE_PASS exact artifact accepted; tampered, missing and unlisted payloads refused")
