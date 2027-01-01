from pathlib import Path
import hashlib,sys
assert __debug__ and len(sys.argv)==2
d=Path(sys.argv[1])
pins={'audit.py': '07a345861c45d9826a70036d2c7cf6316534524ad8daed5f10082393027b9eb5', 'project-local.py': 'c90a4c59caa35cc5e01bf29760abb8686ebd90b4055f43f8cf32815e421e9e1b', 'worker-owner.mjs': '3421a4c40c6250b3ffba3ea2a65dd4c03eaed6628fd8f8bbc1cfc4e6ec5b21b7', 'strict-server.py': '2226c49ab3d4af07264ab11c5dd4d8e0c793de12850d854e65403fd860b52b2d', 'verify-ci-graph.py': '66293e70d7f90046c1a66f037b1515e1ae39fa663b86382145257d4c0f4bcb3e', 'requirements-ci.txt': '8f7368ed774fe1e69f83f0dad05cd8f3f047a9634c166b1a31e828a449556411'}
for n,h in pins.items():
 p=d/n;assert p.is_file() and not p.is_symlink() and hashlib.sha256(p.read_bytes()).hexdigest()==h,n
print("PRIOR_REAL_LOCAL_BOUNDARY_PINS_PASS exactScripts=6")
