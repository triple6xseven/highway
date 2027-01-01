#!/usr/bin/env python3
"""Restore only exact original resource bytes, fail closed before publication."""
from pathlib import Path,PurePosixPath
import hashlib,io,json,re,shutil,stat,sys,tempfile,zipfile
here=Path(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
def safe(n):
    p=PurePosixPath(n)
    return bool(n) and not p.is_absolute() and p.as_posix()==n and '\\' not in n and all(x not in ('','.','..') for x in p.parts)
def restore(output):
    assert not output.exists()
    p=here/'RESOURCE-PINS.json';pins=json.loads(p.read_bytes())
    manifest=json.loads((here/'RESOURCE-CAPSULES.json').read_bytes())
    assert manifest['resourcePinsSHA256']==sha(p.read_bytes()) and manifest['sourceGraph']==pins['sourceGraph']
    assert manifest['assetLeaves']==pins['newAssetLeaves'] and manifest['assetBytes']==pins['newAssetBytes']
    folder=here/'resource-capsules';seen=set();parts=set()
    assert folder.is_dir() and not folder.is_symlink()
    with tempfile.TemporaryDirectory(dir=output.parent,prefix='verified-resource-capsules-') as name:
        temp=Path(name)/'restored';temp.mkdir()
        for pack in manifest['packs']:
            assert re.fullmatch('[A-Za-z0-9]+',pack['family'])
            chunks=[]
            for i,q in enumerate(pack['parts']):
                n=q['file'];assert n==f"{pack['family']}-{i:03d}.zip.part" and n not in parts
                f=folder/n
                assert f.is_file() and not f.is_symlink()
                b=f.read_bytes();assert 0<len(b)<=750_000 and len(b)==q['bytes'] and sha(b)==q['sha256']
                chunks.append(b);parts.add(n)
            raw=b''.join(chunks);assert len(raw)==pack['zipBytes'] and sha(raw)==pack['zipSHA256']
            with zipfile.ZipFile(io.BytesIO(raw)) as z:
                infos=z.infolist();names=[i.filename for i in infos]
                assert names==pack['files'] and len(names)==len(set(names))
                for i in infos:
                    n=i.filename
                    assert safe(n) and not i.is_dir() and not stat.S_ISLNK(i.external_attr>>16) and not i.flag_bits&1 and n not in seen and n in pins['files']
                    info=pins['files'][n];assert i.file_size==info['bytes'] and 0<i.file_size<10_000_000
                    b=z.read(i);assert len(b)==info['bytes'] and sha(b)==info['sha256']
                    f=temp/n;f.parent.mkdir(exist_ok=True,parents=True);f.write_bytes(b);seen.add(n)
        assert seen==set(pins['files']) and parts=={f.name for f in folder.iterdir()}
        temp.rename(output)
    print('ORIGINAL_PRODUCT_AUTHENTIC_RESOURCES_PASS',manifest['sourceGraph'],len(seen),'assetBytes',manifest['assetBytes'],flush=True)
if __name__=='__main__':restore(Path(sys.argv[1]))
