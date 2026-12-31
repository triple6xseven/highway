"""Extend the pinned host graph only; no production admission or draw claims."""
from pathlib import Path
import hashlib, os, shlex, shutil, sys, tempfile
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-city-map'
oracle=Path(sys.argv.pop()).resolve()
assert hashlib.sha256(oracle.read_bytes()).hexdigest()=='9eeaf2c7293d0c3d9aca6968dcdb8a300b59ff0bc884280260b69ad54fab28f9'
os.environ['HIGHWAY_CONTINUOUS_ORACLE']=str(oracle)
compiler=os.environ.get('SWIFTC') or shutil.which('swiftc')
assert compiler
s=(OLD/'verify-host.py').read_text().replace('09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef','18b1c82f590e34dacc8788fe7800d0bb7e4ca7e82ccaa56ef8ec9729311acd70')
needle="'GARAGE_TAIL':(HERE.parent/'product-garage-entry'/'GarageTail.swift.txt').read_text()"
assert s.count(needle)==1
s=s.replace(needle,needle+'+CONTINUOUS_TAIL')
with tempfile.TemporaryDirectory() as d:
    wrapper=Path(d)/'swiftc'
    wrapper.write_text('#!/bin/sh\nexec '+shlex.quote(compiler)+' -D HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS "$@"\n')
    wrapper.chmod(0o700)
    os.environ['SWIFTC']=str(wrapper)
    exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'city_continuous_host','CONTINUOUS_TAIL':(HERE/'ContinuousTail.swift.txt').read_text()})
