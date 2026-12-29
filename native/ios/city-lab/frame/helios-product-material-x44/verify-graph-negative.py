#!/usr/bin/env python3
"""No counterfeit Stage, binder, old uniform gate or extra source accepted."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import shutil,subprocess,sys
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==2,'verify-graph-negative.py EXACT_X43_CANDIDATE_DIR'
s=Path(sys.argv[1]).resolve();cases=[('CityPracticeStage.swift','corrupt'),('CityHeliosProductBindingX42.swift','corrupt'),('CityStockTerrainContract.swift','corrupt'),('CityHeliosControlledSourceView.swift','corrupt'),('CityPracticeStage.swift','missing'),('UnauthorizedStage.swift','extra')]
with TemporaryDirectory(prefix='x44-material-negative-') as name:
 d=Path(name)
 for i,(leaf,mode) in enumerate(cases):
  src=d/f'source-{i}';out=d/f'output-{i}';shutil.copytree(s,src)
  p=src/leaf
  if mode=='corrupt':p.write_bytes(p.read_bytes()+b'\n')
  elif mode=='missing':p.unlink()
  else:p.write_bytes(b'// unauthorized source')
  r=subprocess.run([sys.executable,HERE/'prepare-product.py',src,out],capture_output=True,text=True)
  assert r.returncode!=0 and not out.exists(),f'mutant created output: {leaf} {mode}'
  print('X44_REFUSED',leaf,mode)
 a=d/'rebuild-one';b=d/'rebuild-two'
 for p in (a,b):subprocess.run([sys.executable,HERE/'prepare-product.py',s,p],check=True)
 assert (a/'MaterialGraph.v1.json').read_bytes()==(b/'MaterialGraph.v1.json').read_bytes()
 print('X44_GRAPH_NEGATIVE_PASS',len(cases),'deterministic',sha256((a/'MaterialGraph.v1.json').read_bytes()).hexdigest())
