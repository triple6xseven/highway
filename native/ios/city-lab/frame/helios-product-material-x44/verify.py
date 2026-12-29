#!/usr/bin/env python3
"""Re-use the exactly authenticated X43 host graph, then X44 typed owner."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip,os,shlex,subprocess,sys
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
X43=FRAME.parent/'app/helios-product-render-bridge-x43'
assert len(sys.argv)==6,'verify.py ORACLE REGISTRY COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON'
raw=(X43/'verify-host.py').read_bytes();assert sha256(raw).hexdigest()=='b1cbcfa8f73e32e791057b2caf06aae03e5dea1e2de957f951a199db1bdc32e9'
s=raw.decode()
def one(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b,1)
one('HERE=Path(__file__).resolve().parent',f'HERE=Path({str(X43)!r})')
# Preserve actual 74-source X43 graph verification. Only then derive the new
# generated Stage/binder/test-main. Production source owner is never edited.
one('PY_X43\n"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY',
    'PY_X43\npython3 '+shlex.quote(str(HERE/'make-overlays.py'))+' "$tmp/CityPracticeStage.swift" "$tmp/CityHeliosProductBindingX42.swift" "$tmp/RuntimeChecks.swift"\nsrc+=('+shlex.quote(str(HERE/'CityHeliosProductMaterialX44.swift'))+')\ncat '+shlex.quote(str(HERE/'HostMaterialChecks.swift'))+' >> "$tmp/RuntimeChecks.swift"\n"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY')
with TemporaryDirectory(prefix='x44-host-material-') as name:
    d=Path(name);source=gzip.decompress((FRAME/'helios-material-camera-x37/SourceMaterial.v1.json.gz').read_bytes());assert sha256(source).hexdigest()=='199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6';(d/'source.json').write_bytes(source)
    runner=d/'verify-x43-then-x44.py';runner.write_text(s)
    subprocess.run([sys.executable,runner,*sys.argv[1:]],env={**os.environ,'X44_SOURCE_MATERIAL':str(d/'source.json')},check=True)
