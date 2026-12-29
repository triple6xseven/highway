#!/usr/bin/env python3
"""Use the exact independently-owned 78-source joined X44 host graph."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip,os,shlex,subprocess,sys
HERE=Path(__file__).resolve().parent
assert len(sys.argv)==9,'verify-joined.py JOINED_CHECKOUT COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON OLD_ORACLE OUTER_ORACLE NEXT_ORACLE REGISTRY'
J=Path(sys.argv[1]).resolve()/'native/ios/city-lab/app/helios-product-joined-x44'
raw=(J/'verify-host.py').read_bytes();assert sha256(raw).hexdigest()=='87570ef9572b1e6138a73e25cb2585df2903f441ce101880b515fa0dc7ea481f'
s=raw.decode()
def one(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b,1)
one('HERE=Path(__file__).resolve().parent',f'HERE=Path({str(J)!r})')
one('PY_X44\n"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY',
    'PY_X44\npython3 '+shlex.quote(str(HERE/'make-overlays.py'))+' "$tmp/CityPracticeStage.swift" "$tmp/CityHeliosProductBindingX43.swift" "$tmp/RuntimeChecks.swift"\nsrc+=('+shlex.quote(str(HERE/'CityHeliosProductMaterialX44.swift'))+')\nsed \'s/CityHeliosProductBindingX42/CityHeliosProductBindingX43/g\' '+shlex.quote(str(HERE/'HostMaterialChecks.swift'))+' >> "$tmp/RuntimeChecks.swift"\n"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY')
with TemporaryDirectory(prefix='x44-joined-material-') as name:
 d=Path(name);source=gzip.decompress((HERE.parent/'helios-material-camera-x37/SourceMaterial.v1.json.gz').read_bytes());assert sha256(source).hexdigest()=='199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6';(d/'source.json').write_bytes(source)
 runner=d/'verify-joined-then-material.py';runner.write_text(s)
 subprocess.run([sys.executable,runner,*sys.argv[2:5],'--sealed',*sys.argv[5:]],env={**os.environ,'X44_SOURCE_MATERIAL':str(d/'source.json')},check=True)
