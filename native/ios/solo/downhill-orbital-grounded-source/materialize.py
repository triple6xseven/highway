#!/usr/bin/env python3
"""Rebuild the two exact shared leave replacements, copy three private typed leaves, and verify authored bytes. Never edit a selected parent."""
from pathlib import Path
import base64,hashlib,json,re,subprocess,sys
here=Path(__file__).parent; parent,source,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir()
graph=json.loads((here/'NATIVE-GRAPH-r1.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest()
raw=(source/'orbital-geometry/centerline.bin').read_bytes();authored=json.loads((source/'orbital-geometry/source-route-data.json').read_bytes())
assert authored['route']['index']==14 and authored['route']['layout']==2 and authored['route']['version']==4 and authored['route']['banked'] and not authored['route']['divided'] and authored['route']['halfWidth']==8.6
assert len(raw)==76816 and H(raw)==authored['table']['sha256']=='8e489d1423636811a7a0e8e7f044d56ea5071467902b2413a9a06548705e9590'
subprocess.run([sys.executable,'-B',str(here/'materialize-shared.py'),str(parent),str(out)],check=True)
for p in (here/'private').glob('*.swift'):
    data=p.read_bytes();assert H(data)==graph['privateLeaves'][p.name]
    if p.name=='OrbitalRouteData.generated.swift':
        s=data.decode();text=s.split('static let centerlineBase64 = """',1)[1].split('"""',1)[0];assert base64.b64decode(re.sub(r'\s+','',text),validate=True)==raw
        for name,value in [('headings',authored['headings']),('bankKnots',authored['bankKnots']),('harmonics',authored['vertical']['harmonics']),('crests',authored['vertical']['crests'])]:
            line=next(l for l in s.splitlines() if 'static let '+name+':' in l);actual=json.loads(line.split(' = ',1)[1].replace('(','[').replace(')',']'));assert actual==value,(name,actual,value)
        assert 'static let drop = 108.0' in s and authored['vertical']['drop']==108
    (out/p.name).write_bytes(data)
assert {f.name:H(f.read_bytes()) for f in out.glob('*.swift')}==graph['privateLeaves']
print('ORBITAL_TYPED_AUTHORED_AND_NATIVE_LEAVES_PASS new=3 replacements=2 productActivation=false')
