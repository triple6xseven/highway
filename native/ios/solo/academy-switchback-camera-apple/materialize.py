#!/usr/bin/env python3
"""Preserve exact #104 iPhoneOS graph; materialize separate simulator stamp witness only."""
from pathlib import Path
import hashlib,json,shutil,tempfile,sys
here=Path(__file__).resolve().parent;m=json.loads((here/'GRAPH.json').read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(root,kind):
 p=list(root.iterdir());assert len(p)==m['leaves']==479 and all(x.is_file()and not x.is_symlink()and x.suffix=='.swift' for x in p)
 r={x.name:H(x.read_bytes())for x in p};assert H(C(r))==m['deviceGraph' if kind=='device' else 'simulatorWitnessGraph']
 for n,v in m['changes'].items():assert r[n]==v['before' if kind=='device' else 'after']
 return r
assert m['deviceGraphUnmodified'] and m['simulatorOnlyInstrumentation'] and not m['productActivation'] and not m['actualDeviceSDK'] and not m['actualPhysicalPresentedTime']
assert m['simulatorWitnessFlags']==m['deviceFlags']+['HIGHWAY_NATIVE_ACADEMY_UI_WITNESS','HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS'] and len(m['deviceFlags'])==86 and len(set(m['simulatorWitnessFlags']))==88
if sys.argv[1]=='--verify':
 kind,root=sys.argv[2:];assert kind in ('device','simulator');scan(Path(root).resolve(),kind);print('ACADEMY_CAMERA_EXACT_GRAPH_PASS',kind,m['deviceGraph' if kind=='device' else 'simulatorWitnessGraph']);sys.exit()
base,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists() and base not in out.parents and here not in out.parents
old=scan(base,'device');changes={p.name:p for p in (here/'overlays').glob('*.swift')};assert set(changes)==set(m['changes']) and all(H(p.read_bytes())==m['changes'][n]['after']for n,p in changes.items());out.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='.academy-camera-ui-witness-',dir=out.parent)as tmp:
 selected=Path(tmp)/'selected';selected.mkdir()
 for n in old:shutil.copyfile(changes.get(n,base/n),selected/n)
 scan(selected,'simulator');assert scan(base,'device')==old;selected.rename(out)
print('ACADEMY_CAMERA_SIMULATOR_ONLY_WITNESS_GRAPH_MATERIALIZED',m['simulatorWitnessGraph'],'device graph preserved',m['deviceGraph'])
