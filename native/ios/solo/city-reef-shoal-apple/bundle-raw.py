#!/usr/bin/env python3
"""Lossless raw artifact bundle, keep originals even when audit fails."""
from pathlib import Path
import zipfile,hashlib,sys
root,out=map(Path,sys.argv[1:])
assert root.is_dir() and not out.exists()
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for p in sorted(root.rglob('*')):
  if p.is_file():z.write(p,p.relative_to(root))
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
print('SHOAL_RAW_ARTIFACTS_RETAINED',out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
