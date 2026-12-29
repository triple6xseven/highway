#!/usr/bin/env python3
"""Run exact X38 whole-stage host gate, then X41 test-only visual observation."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip, os, shlex, subprocess, sys
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
CITY=FRAME.parent
Q=CITY/'app/helios-runtime-window-x38'
assert len(sys.argv)==6,'verify.py ORACLE REGISTRY COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON'
for i in [1,2,4,5]:assert Path(sys.argv[i]).is_file(),f'missing input {sys.argv[i]}'
assert Path(sys.argv[3]).is_dir()
raw=(Q/'verify.sh').read_bytes();assert sha256(raw).hexdigest()=='2ba6faa47718ab4a10ba30a0307d9555394fc5c65a54ddd6a41399ebabf05e07'
s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
with TemporaryDirectory(prefix='x41-visual-gate-') as name:
 d=Path(name);proof=d/'proof'
 subprocess.run([sys.executable,FRAME/'helios-facade-loader-x36/prepare.py','--prepare',proof],check=True)
 wet=gzip.decompress((FRAME/'helios-wet-raster-x40/SourceRaster.v1.json.gz').read_bytes());assert sha256(wet).hexdigest()=='22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c';(d/'wet.json').write_bytes(wet)
 wire=gzip.decompress((HERE/'SourceDynamic.v1.json.gz').read_bytes());assert sha256(wire).hexdigest()=='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7';(d/'source.json').write_bytes(wire)
 change('q=$(cd "$(dirname "$0")"&&pwd);','q='+shlex.quote(str(Q))+';x41='+shlex.quote(str(HERE))+';')
 # Preserve original generated hashes check before appending limited test
 # projection seams. This exact X38 script is itself authenticated above.
 change('"${SWIFTC:-swiftc}" -Onone', '''python3 "$x41/make-host-admission.py" "$tmp"
src+=("$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift"
 "$frame/terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$frame/terrain/visual-context-resource/CityTerrainVisualResource.swift"
 "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$world/city-buildings-visual-x34/CityBuildingsVisualPack.swift" "$frame/helios-facade-loader-x36/CityHeliosFacadeSupplement.swift" "$frame/helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift" "$tmp/CityHeliosControlledSourceView.swift"
 "$world/city-skyline-visual-x34/CitySkylineVisualResources.swift" "$world/city-skyline-visual-x34/CitySkylineSelection.swift" "$frame/advanced-palm-city-x34/CityAdvancedPalmCatalogue.swift" "$x41/CityHeliosProductVisualAdmission.swift" "$x41/HostVisualChecks.swift" "$frame/helios-wet-raster-x40/RasterFixture.swift")
"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY''')
 change('"$tmp/package" "$terrain/fixtures"\n','"$tmp/package" "$terrain/fixtures" '+ ' '.join(map(shlex.quote,[str(d/'source.json'),str(Path(sys.argv[3]).resolve()),str(Path(sys.argv[4]).resolve()),str(proof),str(CITY/'world/city-skyline-visual-x34/fixtures'),str(FRAME/'advanced-palm-city-x34/fixtures/PalmCityPlacements.json'),str(Path(sys.argv[5]).resolve()),str(d/'wet.json')]))+'\n')
 script=d/'verify-x41.sh';script.write_text(s)
 subprocess.run(['bash',script,'--sealed-oracle',Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve()],check=True)
