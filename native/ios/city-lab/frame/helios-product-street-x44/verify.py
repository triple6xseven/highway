#!/usr/bin/env python3
"""Exact X41/X43 actual Stage graph plus current original X44 street rows."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip,shlex,subprocess,sys
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
X41=FRAME/'helios-product-visual-admission-x41';X42=FRAME/'helios-product-glow-x42';X43=FRAME/'helios-product-glow-stage-x43'
assert len(sys.argv)==6,'verify.py ORACLE REGISTRY COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON'
assert sha256((X43/'verify.py').read_bytes()).hexdigest()=='47fe453a6bece3e693da8e58ab055bd0315b8b597ebcf96fc5bcb1fe1bd131d9'
raw=(X41/'verify.py').read_bytes()
assert sha256(raw).hexdigest()=='20d066ecaaa8db436522dc647e228d45203fdf2592be49b9f2f961c8e30162df'
s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
with TemporaryDirectory(prefix='x44-street-gate-') as name:
 d=Path(name);g=d/'glow-views.json';w=d/'street-views.json'
 g.write_bytes(gzip.decompress((X42/'SourceGlowViews.v1.json.gz').read_bytes()))
 assert sha256(g.read_bytes()).hexdigest()=='59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93'
 w.write_bytes(gzip.decompress((HERE/'SourceStreetViews.v1.json.gz').read_bytes()))
 assert sha256(w.read_bytes()).hexdigest()=='628eb7e70e788089abe100fd8bfc267983bab2d16fe0306ca80730b4f5b91888'
 change('HERE=Path(__file__).resolve().parent','HERE=Path('+repr(str(X41))+')')
 change('python3 "$x41/make-host-admission.py" "$tmp"',
     'python3 "$x41/make-host-admission.py" "$tmp"\npython3 '+shlex.quote(str(X43/'make-glow-overlay.py'))+' "$tmp"\npython3 '+shlex.quote(str(HERE/'make-street-overlay.py'))+' "$tmp"')
 change('"$x41/CityHeliosProductVisualAdmission.swift"','"$tmp/CityHeliosProductVisualAdmission.swift"')
 change('"$x41/HostVisualChecks.swift"',
     '"$x41/HostVisualChecks.swift" "$frame/advanced-player-look-x33/CityX33TransparentOrder.swift" "$frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift" "$frame/helios-product-glow-x42/CityBuildingGlow.swift" "$frame/helios-product-glow-x42/CityBuildingGlowMetal.swift" "$world/vehicle-street-visual-qualification/CityStreetVisualQualification.swift" "$world/vehicle-street-mesh-qualification/CityStreetMeshPack.swift" "$world/street-advert-texture/CityStreetAdvertMetal.swift" "$tmp/HostGlowStageChecks.swift" '
     +' '.join(map(shlex.quote,[str(X43/'CityHeliosGlowStageOwner.swift')]+[str(HERE/n) for n in ['CityX44StreetPlacements.swift','CityX44StreetStageOwner.swift','CityX44StreetMetal.swift','StreetScopeChecks.swift','AppleStreetScopeChecks.swift']])))
 change('-D HIGHWAY_CITY_CHASE_HOST_ONLY','-D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_X43_GLOW_STAGE_HOST_ONLY -D HIGHWAY_X44_STREET_STAGE_HOST_ONLY')
 change("str(d/'wet.json')", "str(d/'wet.json'),"+",".join(map(repr,map(str,[X42,g,HERE,w]))))
 p=d/'verify-x44.py';p.write_text(s)
 subprocess.run([sys.executable,p,*sys.argv[1:]],check=True)
