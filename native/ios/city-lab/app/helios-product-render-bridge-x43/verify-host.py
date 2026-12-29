"""Exact X42 original physical host + X43 same-Stage source bridge."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip,os,shlex,subprocess,sys
HERE=Path(__file__).resolve().parent
CITY=HERE.parent.parent
FRAME=CITY/'frame'
X42=HERE.parent/'helios-product-binding-x42'
X41=FRAME/'helios-product-visual-admission-x41'
assert len(sys.argv)==6,'verify-host.py ORACLE REGISTRY COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON'
raw=(X42/'verify-host.sh').read_bytes()
assert sha256(raw).hexdigest()=='2334cdc7813c9ee579752ea15a256df35eb70e8ca69dfd10ba997f7b1fb93a30'
s=raw.decode()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('X42 runner anchor '+a[:80])
    s=s.replace(a,b,1)
with TemporaryDirectory(prefix='x43-bridge-host-') as name:
    d=Path(name);proof=d/'proof'
    subprocess.run([sys.executable,FRAME/'helios-facade-loader-x36/prepare.py','--prepare',proof],check=True)
    wire=gzip.decompress((X41/'SourceDynamic.v1.json.gz').read_bytes())
    assert sha256(wire).hexdigest()=='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7'
    (d/'source.json').write_bytes(wire)
    change('x42=$(cd "$(dirname "$0")"&&pwd);','x42='+shlex.quote(str(X42))+';x43='+shlex.quote(str(HERE))+';x41visual='+shlex.quote(str(X41))+';')
    # Original 55-file graph is verified *first*. Replace only the named
    # Stage/binder/test-main owners in disposable copies, add explicit
    # native source files, exact shared-pass and witness comparisons.
    change('"${SWIFTC:-swiftc}" -Onone', '''mv "$tmp/CityPracticeStage.swift" "$tmp/OldStage.swift"
python3 "$x43/make-stage-bridge.py" "$tmp/OldStage.swift" "$tmp/CityPracticeStage.swift"
python3 "$x43/make-binding-host-overlay.py" "$x42/CityHeliosProductBindingX42.swift" "$tmp/CityHeliosProductBindingX42.swift"
[[ "${src[54]}" == "$x42/CityHeliosProductBindingX42.swift" ]]
src[54]="$tmp/CityHeliosProductBindingX42.swift"
python3 "$x43/make-host-main.py" "$tmp/RuntimeChecks.swift"
cat "$x43/HostChecks.swift" >> "$tmp/RuntimeChecks.swift"
python3 "$x43/make-palette-overlay.py" "$frame/helios-material-camera-x37/CityHeliosControlledSourceView.swift" "$tmp/CityHeliosControlledSourceView.swift"
src+=("$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift"
 "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift"
 "$frame/terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$frame/terrain/visual-context-resource/CityTerrainVisualResource.swift"
 "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$world/city-buildings-visual-x34/CityBuildingsVisualPack.swift"
 "$frame/helios-facade-loader-x36/CityHeliosFacadeSupplement.swift" "$frame/helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift" "$tmp/CityHeliosControlledSourceView.swift"
 "$world/city-skyline-visual-x34/CitySkylineVisualResources.swift" "$world/city-skyline-visual-x34/CitySkylineSelection.swift"
 "$frame/advanced-palm-city-x34/CityAdvancedPalmCatalogue.swift" "$x41visual/CityHeliosProductVisualAdmission.swift"
 "$frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift" "$frame/stage-populated-metal-x34/CityX34SharedPassTransaction.swift"
 "$x43/CityHeliosRenderResourcesX43.swift")
python3 - "$x43/exact-host-graph-sha256.txt" "${src[@]}" <<'PY_X43'
from hashlib import sha256
from pathlib import Path
import sys
a=[sha256(Path(p).read_bytes()).hexdigest()+" "+Path(p).name for p in sys.argv[2:]]
b=Path(sys.argv[1]).read_text().splitlines()
if a!=b: raise SystemExit("X43 exact host graph mismatch")
print("X43 exact host graph",len(a))
PY_X43
"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY''')
    change('"$tmp/package" "$terrain/fixtures"\n','"$tmp/package" "$terrain/fixtures" '+ ' '.join(map(shlex.quote,[str(d/'source.json'),str(Path(sys.argv[3]).resolve()),str(Path(sys.argv[4]).resolve()),str(proof),str(CITY/'world/city-skyline-visual-x34/fixtures'),str(FRAME/'advanced-palm-city-x34/fixtures/PalmCityPlacements.json'),str(Path(sys.argv[5]).resolve())]))+'\n')
    script=d/'verify-x43.sh';script.write_text(s)
    subprocess.run(['bash',script,'--sealed-oracle',Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve()],check=True)
