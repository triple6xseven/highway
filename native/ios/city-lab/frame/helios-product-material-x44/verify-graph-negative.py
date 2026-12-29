#!/usr/bin/env python3
"""No counterfeit Stage, binder, old uniform gate or extra source accepted."""
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import shutil,subprocess,sys
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==2 or (len(sys.argv)==3 and sys.argv[1]=='--joined'),'verify-graph-negative.py EXACT_X43_CANDIDATE_DIR | --joined EXACT_JOINED_ROOT'
joined=len(sys.argv)==3;s=Path(sys.argv[-1]).resolve();files=s/'candidate' if joined else s
binder='CityHeliosProductBindingX43.swift' if joined else 'CityHeliosProductBindingX42.swift'
cases=[('CityPracticeStage.swift','corrupt'),(binder,'corrupt'),('CityStockTerrainContract.swift','corrupt'),('CityHeliosControlledSourceView.swift','corrupt'),('CityPracticeStage.swift','missing'),('UnauthorizedStage.swift','extra')]
if joined:cases += [('CityHeliosProductBindingX42.swift','corrupt'),('JoinedGraph.v1.json','manifest')]
def run(src,out):return [sys.executable,HERE/'prepare-product.py',*(['--joined'] if joined else []),src,out]
with TemporaryDirectory(prefix='x44-material-negative-') as name:
 d=Path(name)
 for i,(leaf,mode) in enumerate(cases):
  src=d/f'source-{i}';out=d/f'output-{i}'
  if joined:
   src.mkdir();shutil.copytree(files,src/'candidate');shutil.copyfile(s/'JoinedGraph.v1.json',src/'JoinedGraph.v1.json')
  else:shutil.copytree(files,src)
  p=(src/'candidate' if joined and mode!='manifest' else src)/leaf
  if mode in ('corrupt','manifest'):p.write_bytes(p.read_bytes()+b'\n')
  elif mode=='missing':p.unlink()
  else:p.write_bytes(b'// unauthorized source')
  r=subprocess.run(run(src,out),capture_output=True,text=True)
  assert r.returncode!=0 and not out.exists(),f'mutant created output: {leaf} {mode}'
  print('X44_REFUSED',leaf,mode)
 a=d/'rebuild-one';b=d/'rebuild-two'
 for p in (a,b):subprocess.run(run(s,p),check=True)
 assert (a/'MaterialGraph.v1.json').read_bytes()==(b/'MaterialGraph.v1.json').read_bytes()
 print('X44_GRAPH_NEGATIVE_PASS',len(cases),'deterministic',sha256((a/'MaterialGraph.v1.json').read_bytes()).hexdigest())
