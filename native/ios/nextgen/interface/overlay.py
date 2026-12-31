"""Staged UIKit owner integration on exact Native Lab Build51; no new app."""
import hashlib,json,subprocess,tempfile,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408'
FILES=['native/ios/solo/launch/NativeSoloMenuController.swift','native/ios/appearance/ui/NativeGarageBodyBoardController.swift']
def digest(f):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def transform(files):
 assert len(files)==316 and digest(files)==BASE
 out=dict(files)
 with tempfile.TemporaryDirectory() as td:
  p=Path(td)
  for n in FILES:
   q=p/n;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(files[q.name])
  subprocess.run(['git','apply','--check',str(HERE/'STAGE-OWNERS.patch')],cwd=p,check=True)
  subprocess.run(['git','apply',str(HERE/'STAGE-OWNERS.patch')],cwd=p,check=True)
  for n in FILES:
   q=p/n;out[q.name]=q.read_bytes()
 for n in ('RouteFolio.swift','RouteFolioSpread.swift'):
  assert n not in out
  out[n]=(HERE/n).read_bytes()
 assert {n for n in files if files[n]!=out[n]}=={Path(n).name for n in FILES}
 assert len(out)==318
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 f=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in f.items():(b/n).write_bytes(v)
 print('ASHLEY_NEXTGEN_FOLIO_GRAPH_PASS inputs=318 graphSHA='+digest(f)+' changedOwners=2 gameplayAndSpeedometerUnchanged=true noIPA=true')
