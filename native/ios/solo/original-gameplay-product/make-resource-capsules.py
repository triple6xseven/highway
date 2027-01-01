#!/usr/bin/env python3
"""Compact reproducible original assets, split into stable per-family Git blobs.

Input is the source-authenticated staging inventory, not external content.
Existing files are reused only when byte-identical. No executable, music,
Metal library, or code-signed package is accepted here.
"""
from pathlib import Path,PurePosixPath
import hashlib,io,json,re,sys,zipfile
here=Path(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
canon=lambda d:(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
def group(name):
    p=PurePosixPath(name)
    if len(p.parts)>1:return p.parts[0]
    for n in ('Saffron','Foxfire'):
        if name.startswith(n):return n
    raise AssertionError(name)
def make(root,output=here/'resource-capsules'):
    pins=json.loads((here/'RESOURCE-PINS.json').read_text())
    actual={}
    for p in root.rglob('*'):
        assert not p.is_symlink()
        if p.is_file():
            n=p.relative_to(root).as_posix()
            assert not n.lower().endswith(('.metallib','.ipa','.mp3','.m4a','.ogg','.wav','.aiff','.flac'))
            actual[n]={'bytes':p.stat().st_size,'sha256':sha(p.read_bytes())}
    assert pins['files']==actual
    output.mkdir(exist_ok=True)
    by={}
    for n in sorted(actual):by.setdefault(group(n),[]).append(n)
    pack=[]
    all_parts=set()
    for family,names in sorted(by.items()):
        assert re.fullmatch('[A-Za-z0-9]+',family)
        stream=io.BytesIO()
        with zipfile.ZipFile(stream,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9,allowZip64=False) as z:
            for n in names:
                info=zipfile.ZipInfo(n,(2027,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
                z.writestr(info,(root/n).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        raw=stream.getvalue();parts=[]
        for i,k in enumerate(range(0,len(raw),750_000)):
            data=raw[k:k+750_000]
            n=f'{family}-{i:03d}.zip.part'
            dest=output/n
            assert not dest.is_symlink()
            if dest.exists():assert dest.read_bytes()==data,('nonidentical existing source group',family)
            else:dest.write_bytes(data)
            parts.append({'file':n,'bytes':len(data),'sha256':sha(data)});all_parts.add(n)
        pack.append({'family':family,'zipBytes':len(raw),'zipSHA256':sha(raw),'files':names,'parts':parts})
    assert {p.name for p in output.iterdir()}==all_parts
    result={'schema':'highway-original-gameplay-resource-capsules-v1','resourcePinsSHA256':sha((here/'RESOURCE-PINS.json').read_bytes()),'sourceGraph':pins['sourceGraph'],'assetLeaves':len(actual),'assetBytes':sum(v['bytes'] for v in actual.values()),'packs':pack}
    (here/'RESOURCE-CAPSULES.json').write_bytes(canon(result))
    print(len(pack),'families',len(all_parts),'parts',sum(p['zipBytes'] for p in pack),'compressed bytes')
if __name__=='__main__':make(Path(sys.argv[1]))
