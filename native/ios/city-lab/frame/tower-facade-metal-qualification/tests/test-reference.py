#!/usr/bin/env python3
"""Independent exact reference admission failure controls."""
import shutil,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
import reference as r

original=Path(sys.argv[1]).absolute();r.verify(original)
def refused(name,fn):
    try:fn()
    except (ValueError,OSError):print('TOWER_FACADE_REFERENCE_NEGATIVE_PASS',name)
    else:raise AssertionError('accepted '+name)
with tempfile.TemporaryDirectory() as work:
    bundle=Path(work)/'bundle';shutil.copytree(original,bundle)
    for name in ('rough.rgba','adverts.rgba','stores.rgba','gles-probes.json','probes.bin'):
        f=bundle/name
        with f.open('r+b') as out:
            first=out.read(1);out.seek(0);out.write(bytes([first[0]^1]))
        refused('same-length corruption '+name,lambda:r.verify(bundle));shutil.copyfile(original/name,f)
    extra=bundle/'extra';extra.write_bytes(b'wrong');refused('extra file',lambda:r.verify(bundle));extra.unlink()
    p=bundle/'adverts.rgba';p.unlink();p.symlink_to(original/'adverts.rgba');refused('linked atlas',lambda:r.verify(bundle));p.unlink();shutil.copyfile(original/'adverts.rgba',p)
    r.verify(bundle)
print('TOWER_FACADE_REFERENCE_NEGATIVE_CONTROLS_PASS')
