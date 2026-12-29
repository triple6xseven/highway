"""Actual existing full-world camera and X37 source host proof; no GPU/SDK."""
import gzip, hashlib, importlib.util, os, subprocess, sys, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
WORLD=FRAME.parent/'world'
sys.dont_write_bytecode=True
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
 p=FRAME/'advanced-chase-world-x32/verify-advanced-world.py'
 spec=importlib.util.spec_from_file_location('x32',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 base=m.sources()
 for file in [FRAME/'terrain/CityTerrainPack.swift',FRAME/'terrain/metal/CityStockTerrainContract.swift',WORLD/'street-advert-texture/CityStreetAdvertAtlas.swift',WORLD/'city-buildings-visual-x34/CityBuildingsVisualPack.swift',FRAME/'helios-facade-loader-x36/CityHeliosFacadeSupplement.swift',FRAME/'helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift']:
  if not any(x.resolve()==file.resolve() for x in base):base.append(file)
 return base
assert len(sys.argv)==3,'COMPOSED_ASSETS_DIR WORLD_OBSTACLES_JSON'
with tempfile.TemporaryDirectory(prefix='x37-host-material-') as name:
 tmp=Path(name);proof=tmp/'proof'
 run(sys.executable,FRAME/'helios-facade-loader-x36/prepare.py','--prepare',proof)
 raw=gzip.decompress((HERE/'SourceMaterial.v1.json.gz').read_bytes());assert hashlib.sha256(raw).hexdigest()=='199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6';(proof/'source-material.json').write_bytes(raw)
 compile=[os.environ.get('SWIFTC','swiftc'),'-O','-whole-module-optimization','-module-cache-path',tmp/'modules','-swift-version','5','-parse-as-library','-D','HIGHWAY_CITY_TERRAIN_HOST_ONLY','-D','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','-D','HIGHWAY_CITY_CHASE_HOST_ONLY',*sources(),HERE/'CityHeliosControlledSourceView.swift',HERE/'SourceViewChecks.swift','-o',tmp/'check']
 run(*compile)
 run(tmp/'check',proof,*sys.argv[1:])
