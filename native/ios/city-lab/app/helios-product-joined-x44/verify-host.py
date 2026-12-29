"""Exact X43 physical14 host + same Stage X43 render/source and optional loader."""
from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
import gzip,shlex,subprocess,sys
HERE=Path(__file__).resolve().parent
CITY=HERE.parent.parent
FRAME=CITY/'frame'
X43=HERE.parent/'helios-product-physical-x43'
X43R=HERE.parent/'helios-product-render-bridge-x43'
X41=FRAME/'helios-product-visual-admission-x41'
VISUAL=CITY/'package/helios-product-visual-assets-x43'
if len(sys.argv) not in (4,9) or (len(sys.argv)==9 and sys.argv[4]!='--sealed'):
    raise SystemExit('verify-host.py COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON WEST_ARCHIVE_JSON [--sealed OLD OUTER NEXT REGISTRY]')
raw=(X43/'verify-host.sh').read_bytes()
if sha256(raw).hexdigest()!='dfc3b2b13f75f969fe919c4468764985162fd98c200bf892b3bfc7137d20808a':
    raise ValueError('unreviewed X43 physical runner')
s=raw.decode()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('X43 runner anchor '+a[:90])
    s=s.replace(a,b,1)
with TemporaryDirectory(prefix='x44-joined-host-') as name:
    d=Path(name).resolve();proof=d/'proof'
    subprocess.run([sys.executable,FRAME/'helios-facade-loader-x36/prepare.py','--prepare',proof],check=True)
    wire=gzip.decompress((X41/'SourceDynamic.v1.json.gz').read_bytes())
    if sha256(wire).hexdigest()!='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7':raise ValueError('source witness drift')
    (d/'source.json').write_bytes(wire)
    extension=d/'CityHeliosVisualAssetsX43'
    subprocess.run([sys.executable,VISUAL/'stage.py','stage',extension],check=True)
    subprocess.run([sys.executable,VISUAL/'stage.py','verify',extension],check=True)
    change('x43=$(cd "$(dirname "$0")"&&pwd);','x43='+shlex.quote(str(X43))+';x44='+shlex.quote(str(HERE))+';x43r='+shlex.quote(str(X43R))+';x41visual='+shlex.quote(str(X41))+';')
    # Preserve exact physical 56-source graph first. Only the authenticated
    # Stage/binder transforms below compose it with actual X43 source owner.
    change('"${SWIFTC:-swiftc}" -Onone', '''mv "$tmp/CityPracticeStage.swift" "$tmp/PhysicalStage.swift"
python3 "$x44/compose-owners.py" stage "$tmp/PhysicalStage.swift" "$tmp/CityPracticeStage.swift"
python3 "$x43r/make-stage-bridge.py" "$tmp/CityPracticeStageX41.swift" "$tmp/RenderOnlyStage.swift"
python3 "$x44/compose-owners.py" reverse-stage "$tmp/RenderOnlyStage.swift" "$tmp/CityPracticeStage.swift"
mv "$tmp/CityHeliosProductBindingX43.swift" "$tmp/PhysicalBinder.swift"
python3 "$x44/compose-owners.py" binder "$tmp/PhysicalBinder.swift" "$tmp/CityHeliosProductBindingX43.swift"
python3 "$x43r/make-binding-host-overlay.py" "$x42/CityHeliosProductBindingX42.swift" "$tmp/CityHeliosProductBindingX42.swift"
[[ "${src[54]}" == "$x42/CityHeliosProductBindingX42.swift" ]]
src[54]="$tmp/CityHeliosProductBindingX42.swift"
python3 "$x44/make-host-main.py" "$tmp/RuntimeChecks.swift"
python3 "$x43r/make-palette-overlay.py" "$frame/helios-material-camera-x37/CityHeliosControlledSourceView.swift" "$tmp/CityHeliosControlledSourceView.swift"
python3 "$x44/compose-owners.py" resources "$x43r/CityHeliosRenderResourcesX43.swift" "$tmp/CityHeliosRenderResourcesX43.swift"
src+=("$frame/chase-camera/CityChaseWorld.swift" "$frame/chase-camera/CityChaseCamera.swift" "$frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift"
 "$frame/advanced-chase-world-x32/CityAdvancedChaseWorld.swift" "$frame/advanced-chase-world-x32/CityAdvancedChaseCamera.swift"
 "$frame/terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$frame/terrain/visual-context-resource/CityTerrainVisualResource.swift"
 "$world/street-advert-texture/CityStreetAdvertAtlas.swift" "$world/city-buildings-visual-x34/CityBuildingsVisualPack.swift"
 "$frame/helios-facade-loader-x36/CityHeliosFacadeSupplement.swift" "$frame/helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift" "$tmp/CityHeliosControlledSourceView.swift"
 "$world/city-skyline-visual-x34/CitySkylineVisualResources.swift" "$world/city-skyline-visual-x34/CitySkylineSelection.swift"
 "$frame/advanced-palm-city-x34/CityAdvancedPalmCatalogue.swift" "$x41visual/CityHeliosProductVisualAdmission.swift"
 "$frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift" "$frame/stage-populated-metal-x34/CityX34SharedPassTransaction.swift"
 "$tmp/CityHeliosRenderResourcesX43.swift"
 "$frame/helios-product-glow-x42/CityBuildingGlow.swift" "$frame/helios-product-skyrail-relic-x42/CityHeliosRailRelic.swift"
 "$city/package/helios-product-visual-assets-x43/CityHeliosVisualResourcesX43.swift")
python3 - "$x44/exact-host-graph-sha256.txt" "${src[@]}" <<'PY_X44'
from hashlib import sha256
from pathlib import Path
import sys
a=[sha256(Path(p).read_bytes()).hexdigest()+" "+Path(p).name for p in sys.argv[2:]]
b=Path(sys.argv[1]).read_text().splitlines()
if a!=b: raise SystemExit("X44 exact host graph mismatch")
print("X44 exact host graph",len(a))
PY_X44
"${SWIFTC:-swiftc}" -Onone -D HIGHWAY_CITY_CHASE_HOST_ONLY''')
    change('"$tmp/next.json"\n','"$tmp/next.json" '+ ' '.join(map(shlex.quote,[str(d/'source.json'),str(Path(sys.argv[1]).resolve()),str(Path(sys.argv[2]).resolve()),str(proof),str(CITY/'world/city-skyline-visual-x34/fixtures'),str(FRAME/'advanced-palm-city-x34/fixtures/PalmCityPlacements.json'),str(Path(sys.argv[3]).resolve()),str(extension)]))+'\n')
    script=d/'verify-x44.sh';script.write_text(s)
    args=[] if len(sys.argv)==4 else ['--sealed',*[str(Path(p).resolve()) for p in sys.argv[5:]]]
    subprocess.run(['bash',script,*args],check=True)
