#!/usr/bin/env python3
"""Materialize exact old game assets plus verified original new source assets.
No executable, signature, Metal library or IPA is produced.
"""
from pathlib import Path
import importlib.util,json,shutil,sys,tempfile,zipfile
here=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('validate',here/'validate-resources.py');v=importlib.util.module_from_spec(s);s.loader.exec_module(v)
donor,new,out=map(Path,sys.argv[1:])
assert not out.exists()
proof=v.verify(donor,new)
with tempfile.TemporaryDirectory(dir=out.parent,prefix='native-product-resources-') as name:
    root=Path(name)/'resources';root.mkdir()
    with zipfile.ZipFile(donor) as z:
        old=json.loads(z.read(v.PREFIX+'X44EngineeringBuildManifest.json'))
        for n,pin in old['resources'].items():
            assert v.leaf(n)
            raw=z.read(v.PREFIX+n)
            assert v.sha(raw)==pin['sha256'] and len(raw)==pin['bytes']
            dest=root/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(raw)
    for f in new.rglob('*'):
        if f.is_file():
            assert not f.is_symlink()
            n=f.relative_to(new).as_posix()
            dest=root/n;assert not dest.exists();dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,dest)
    assert sum(1 for p in root.rglob('*') if p.is_file())==len(old['resources'])+proof['newResources']
    root.rename(out)
print('ORIGINAL_PRODUCT_COMBINED_RESOURCE_ROOT_PASS',proof['graph'],proof['newResources'],flush=True)
