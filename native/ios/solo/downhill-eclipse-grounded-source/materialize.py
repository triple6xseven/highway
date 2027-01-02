#!/usr/bin/env python3
"""Apply exactly two pinned shared leaf changes in a fresh output and verify the three distinct private source leaves against authored data."""
from pathlib import Path
import base64,hashlib,json,re,subprocess,sys
here=Path(__file__).parent; parent,source,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir()
graph=json.loads((here/'NATIVE-GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
base={f.name:H(f.read_bytes()) for f in parent.glob('*.swift')};assert len(base)==graph['parentLeaves']==477 and H(C(base))==graph['parent']
for n,h in graph['changedParentLeaves'].items():
    p=parent/n;b=p.read_bytes();assert H(b)==h;(out/n).write_bytes(b)
subprocess.run(['patch','--batch','--forward','--fuzz=0','-p0','-d',str(out.resolve()),'-i',str((here/'SHARED-DELTA.patch').resolve())],check=True)
raw=(source/'eclipse-geometry/centerline.bin').read_bytes();authored=json.loads((source/'eclipse-geometry/source-route-data.json').read_bytes())
assert authored['route']['index']==15 and authored['route']['layout']==3 and authored['route']['version']==4 and not authored['route']['banked'] and authored['route']['divided'] and authored['route']['halfWidth']==74.5
assert len(raw)==76816 and H(raw)==authored['table']['sha256']=='ba82646be0103e1dc42c9b5b0dfc3dc19a2e5f032be31d86a7d045e8218b8c21'
for p in (here/'private').glob('*.swift'):
    data=p.read_bytes();assert H(data)==graph['privateLeaves'][p.name]
    if p.name=='EclipseRouteData.generated.swift':
        s=data.decode();text=s.split('static let centerlineBase64 = """',1)[1].split('"""',1)[0];assert base64.b64decode(re.sub(r'\s+','',text),validate=True)==raw
        for name,value in [('headings',authored['headings']),('forks',authored['forks']),('harmonics',authored['vertical']['harmonics']),('crests',authored['vertical']['crests'])]:
            line=next(l for l in s.splitlines() if 'static let '+name+':' in l);actual=json.loads(line.split(' = ',1)[1].replace('(','[').replace(')',']'));assert actual==value,(name,actual,value)
        assert 'static let drop=152.0' in s and authored['vertical']['drop']==152 and 'sharedHalfWidth=14.0,branchHalfWidth=9.5,fullGap=46.0' in s and authored['commonHalfWidth']==14 and authored['branchHalfWidth']==9.5 and authored['fullGap']==46
    (out/p.name).write_bytes(data)
assert {f.name:H(f.read_bytes()) for f in out.glob('*.swift')}==graph['privateLeaves']
print('ECLIPSE_DIVIDED_TYPED_AUTHORED_AND_NATIVE_LEAVES_PASS new=3 replacements=2 productActivation=false')
