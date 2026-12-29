"""Install ONLY a separate, exact physical resource directory in scratch.

No app bundle, project, stable alias or product activation is touched.
An existing destination is never replaced.
"""
from pathlib import Path
from hashlib import sha256
import sys,shutil
q=Path(__file__).resolve().parent
world=q.parent.parent/'world'
if len(sys.argv)!=3:raise SystemExit('usage: assemble-physical-package.py EXACT_REGISTRY FRESH/CityHeliosPhysicalAssetsX43')
target=Path(sys.argv[2])
if target.name!='CityHeliosPhysicalAssetsX43' or target.exists() or target.is_symlink():raise SystemExit('refuse existing or misnamed package')
sources=(
    (world/'helios-tile132-qualification-x42'/'terrain-helios-14.json','terrain-helios-14.json',298858,'a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528'),
    (Path(sys.argv[1]),'traffic-registry.json',65081,'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),
    (world/'traffic-only-terrain-x36'/'traffic-only-elevation.bin','traffic-only-elevation.bin',1049904,'b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9'),
)
data={}
for path,name,size,pin in sources:
    if path.is_symlink() or not path.is_file() or path.stat().st_size!=size:raise SystemExit('invalid leaf '+name)
    with path.open('rb') as f:raw=f.read(size+1)
    if len(raw)!=size or sha256(raw).hexdigest()!=pin:raise SystemExit('invalid bytes '+name)
    data[name]=raw
# Use exclusive mkdir; no clobber and clean partial output on own failure.
target.mkdir()
try:
    for name,raw in data.items():
        with (target/name).open('xb') as f:
            f.write(raw)
except BaseException:
    shutil.rmtree(target)
    raise
print('X43_PACKAGE_ASSEMBLED',target.name,len(data),'leaves',sum(map(len,data.values())),'bytes')
