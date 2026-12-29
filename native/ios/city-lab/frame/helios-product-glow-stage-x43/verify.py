#!/usr/bin/env python3
"""Exact X41 Stage qualification, plus X43 read-only current-frame glow."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip, os, shlex, subprocess, sys
HERE=Path(__file__).resolve().parent
X41=HERE.parent/'helios-product-visual-admission-x41';X42=HERE.parent/'helios-product-glow-x42'
assert len(sys.argv)==6,'verify.py ORACLE REGISTRY COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON'
raw=(X41/'verify.py').read_bytes()
assert sha256(raw).hexdigest()=='20d066ecaaa8db436522dc647e228d45203fdf2592be49b9f2f961c8e30162df'
s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
with TemporaryDirectory(prefix='x43-glow-gate-') as name:
 d=Path(name);w=d/'views.json'
 w.write_bytes(gzip.decompress((X42/'SourceGlowViews.v1.json.gz').read_bytes()))
 assert sha256(w.read_bytes()).hexdigest()=='59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93'
 change('HERE=Path(__file__).resolve().parent','HERE=Path('+repr(str(X41))+');x43=Path('+repr(str(HERE))+')')
 change('python3 "$x41/make-host-admission.py" "$tmp"','python3 "$x41/make-host-admission.py" "$tmp"\npython3 '+shlex.quote(str(HERE/'make-glow-overlay.py'))+' "$tmp"')
 change('"$x41/CityHeliosProductVisualAdmission.swift"','"$tmp/CityHeliosProductVisualAdmission.swift"')
 change('"$x41/HostVisualChecks.swift"','"$x41/HostVisualChecks.swift" "$frame/advanced-player-look-x33/CityX33TransparentOrder.swift" "$frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift" "$frame/helios-product-glow-x42/CityBuildingGlow.swift" "$frame/helios-product-glow-x42/CityBuildingGlowMetal.swift" '+ ' '.join(map(shlex.quote,[str(HERE/'CityHeliosGlowStageOwner.swift'),str(HERE/'HostGlowStageChecks.swift'),str(HERE/'AppleRelativeGlowChecks.swift')])))
 change('-D HIGHWAY_CITY_CHASE_HOST_ONLY','-D HIGHWAY_CITY_CHASE_HOST_ONLY -D HIGHWAY_X43_GLOW_STAGE_HOST_ONLY')
 change("str(d/'wet.json')", "str(d/'wet.json'),"+repr(str(X42))+","+repr(str(w)))
 p=d/'verify-x43.py';p.write_text(s)
 subprocess.run([sys.executable,p,*sys.argv[1:]],check=True)
