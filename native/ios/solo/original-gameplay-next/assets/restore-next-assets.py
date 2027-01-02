#!/usr/bin/env python3
"""Rehydrate native source/physical archive resource delta; no app or admission grant."""
from pathlib import Path,PurePosixPath
import gzip,hashlib,json,shutil,stat,sys,tempfile
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(Path,sys.argv[1:]);m=json.loads((here/'ASSET-PINS.json').read_bytes());pins=json.loads((here/'BASE-ASSET-PINS.json').read_bytes());H=lambda x:hashlib.sha256(x).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def safe(n):p=PurePosixPath(n);return n==p.as_posix() and not p.is_absolute() and all(v not in ('.','..','') for v in p.parts)
def hash_file(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
assert m['physicalAdmission'] is False and m['sourceOnly'] is True and not out.exists() and not base.is_symlink() and len(pins)==278
assert all(safe(n) for n in pins) and all(safe(n) for n in m['files']) and not set(pins)&set(m['files'])
actual={p.relative_to(base).as_posix():p for p in base.rglob('*') if p.is_file()};assert set(actual)==set(pins) and not any(p.is_symlink() for p in base.rglob('*'))
for n,p in actual.items():q=pins[n]; assert p.stat().st_size==q['bytes'] and hash_file(p)==q['sha256'],n
parts=set();raw={}
for n,p in m['files'].items():
 data=[]
 for i,q in enumerate(p['parts']):
  part=q['name'];assert part==Path(n).name+'.gz.part'+str(i) and part not in parts;parts.add(part);f=here/'parts'/part;assert f.is_file() and not f.is_symlink();b=f.read_bytes();assert len(b)==q['bytes'] and H(b)==q['sha256'];data.append(b)
 g=b''.join(data);assert len(g)==p['gzipBytes'] and H(g)==p['gzipSHA256'];b=gzip.decompress(g);assert len(b)==p['bytes'] and H(b)==p['sha256'];raw[n]=b
assert parts=={p.name for p in (here/'parts').iterdir()}
with tempfile.TemporaryDirectory(dir=out.parent,prefix='next-original-assets-') as name:
 root=Path(name)/'assets';shutil.copytree(base,root)
 for n,b in raw.items():p=root/n;assert not p.exists();p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
 assert len([p for p in root.rglob('*')if p.is_file()])==281;root.rename(out)
print('NEXT_AUTHENTIC_ASSETS_RESOURCE_DELTA_PASS',len(pins),len(raw),'sourceOnly=true noPhysicalAdmission=true')
