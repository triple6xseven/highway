#!/usr/bin/env python3
"""Restore only the source-authentic original showroom capsule into a private output, exact existing source pins."""
from pathlib import Path,PurePosixPath
import hashlib,io,json,stat,sys,zipfile
here=Path(__file__).resolve().parent;source,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);p=json.loads((here/'RESOURCE-PINS.json').read_bytes());H=lambda x:hashlib.sha256(x).hexdigest();assert H((source/'RESOURCE-PINS.json').read_bytes())==p['originalShowroomProductResourcePinsSHA256'] and H((source/'RESOURCE-CAPSULES.json').read_bytes())==p['originalShowroomCapsuleManifestSHA256'];manifest=json.loads((source/'RESOURCE-CAPSULES.json').read_bytes());cap=next(x for x in manifest['packs']if x['family']=='OriginalShowroomV1');assert cap==p['originalShowroomCapsule'];r=json.loads((source/'RESOURCE-PINS.json').read_bytes())['files'];pins=p['originalShowroomSourceFiles'];assert {n:v for n,v in r.items()if n.startswith('OriginalShowroomV1/')}==pins and len(pins)==17
raw=[]
for part in cap['parts']:
 b=(source/'resource-capsules'/part['file']).read_bytes();assert len(b)==part['bytes'] and H(b)==part['sha256'];raw.append(b)
b=b''.join(raw);assert len(b)==cap['zipBytes'] and H(b)==cap['zipSHA256']
with zipfile.ZipFile(io.BytesIO(b))as z:
 infos=z.infolist();assert len(infos)==len(pins) and set(i.filename for i in infos)==set(cap['files'])==set(pins) and z.testzip() is None
 for i in infos:
  n=i.filename;pp=PurePosixPath(n);assert n==pp.as_posix() and not pp.is_absolute() and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and all(x not in ('','.','..')for x in pp.parts) and i.file_size==pins[n]['bytes'];raw=z.read(i);assert H(raw)==pins[n]['sha256'];q=out/n;q.parent.mkdir(parents=True,exist_ok=True)
  if q.exists():assert q.is_file()and not q.is_symlink() and q.read_bytes()==raw
  else:q.write_bytes(raw)
print('ACTUAL_ORIGINAL_SHOWROOM_CAPSULE_EXACT_SOURCE_RESTORED',len(pins),sum(v['bytes']for v in pins.values()))
