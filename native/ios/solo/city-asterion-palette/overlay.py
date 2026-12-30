import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='5c7be17f4bb6a065b19b71428b6425a760f6d2c3d299eb0e1fb909bc126d93ca'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def pinned(p,h):
 b=p.read_bytes();need(sha(b)==h,'exact pin '+str(p));return b
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh output required')
 files={p.name:p.read_bytes() for p in src.iterdir()};need(len(files)==295 and digest(files)==BASE,'exact prior shared graph')
 n='CityAsterionSourcePalette.swift';need(n not in files,'duplicate source');files[n]=(HERE/n).read_bytes()
 out.mkdir()
 for n,b in files.items():(out/n).write_bytes(b)
 print('ASHLEY_ASTERION_PALETTE_GRAPH_PASS inputs=296 graphSHA='+digest(files)+' activation=false',flush=True)
