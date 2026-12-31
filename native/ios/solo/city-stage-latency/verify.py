"""Profile the selected Build49 test with the exact existing source inputs."""
from pathlib import Path
import os, shlex, shutil, sys, tempfile

here = Path(__file__).resolve().parent
script = here.parent / "city-expanded-admission" / "verify-host.py"
compiler = os.environ.get("SWIFTC") or shutil.which("swiftc")
assert compiler
os.environ["HIGHWAY_LATENCY_SWIFTC"] = compiler
with tempfile.TemporaryDirectory(prefix="hwy-latency-compiler-") as tmp:
    wrapper = Path(tmp) / "swiftc"
    wrapper.write_text("#!/bin/sh\nexec " + shlex.quote(sys.executable) + " " + shlex.quote(str(here / "timed-compiler.py")) + ' "$@"\n')
    wrapper.chmod(0o700)
    os.environ["SWIFTC"] = str(wrapper)
    exec(compile(script.read_text(), str(script), "exec"), {"__file__": str(script), "__name__": "city_stage_latency"})
