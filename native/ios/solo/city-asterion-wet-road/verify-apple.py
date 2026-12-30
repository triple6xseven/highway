"""Use original X40 GPU/X42 diagnostics with a new pinned moving reference."""
import hashlib,importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def run(*a):subprocess.run(list(map(str,a)),check=True)
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def pin(p,h):
 assert hashlib.sha256(p.read_bytes()).hexdigest()==h,str(p);return p
owner,assets=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert platform.system()=='Darwin'
compat=load('metal_target_guard',HERE.parent/'metal-deployment-hotfix/compat.py')
frame=owner/'native/ios/city-lab/frame';world=owner/'native/ios/city-lab/world';terrain=frame/'terrain';old=frame/'helios-wet-raster-x40';diag=frame/'helios-wet-raster-diagnostics-x42'
with tempfile.TemporaryDirectory(prefix='hwy-asterion-wet-') as name:
 d=Path(name);g=d/'prepared'
 run(sys.executable,'-B',HERE/'prepare.py',owner,g)
 run('node',pin(terrain/'visual-context-draw/make-context-shader.mjs','1bf9679552ccf817f5b55a6ca2d913cff282e937f512a7c8d06a36a80486d73f'),d/'A.metal')
 pin(d/'A.metal','efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146')
 run(sys.executable,pin(old/'negative-shader.py','bc692e431a9f60d3371f281c6c0dd9209a9f8848ae84cc2efb2fc201433cb5b1'),d/'A.metal',d/'B.metal')
 pin(d/'B.metal','315f8ffc7e56f2f9641c4a348af6ad929656fb8dd50a349c967499478ef48323')
 for sdk,minimum in [('iphoneos','-mios-version-min=16.0'),('macosx','-mmacosx-version-min=13.0')]:
  for key in ['A','B']:
   air=d/(key+'-'+sdk+'.air');lib=d/(key+'-'+sdk+'.metallib')
   run('xcrun','--sdk',sdk,'metal','-std=metal3.0',minimum,'-fno-fast-math','-c',d/(key+'.metal'),'-o',air)
   run('xcrun','--sdk',sdk,'metallib',air,'-o',lib)
   if sdk=='iphoneos':
    n=compat.verify_metal(lib.read_bytes())
    print('ASHLEY_WET_METAL_TARGET_PASS variant='+key+' ios=16.0 airTriples='+str(n)+' sha='+compat.sha(lib.read_bytes()),flush=True)
 sources=[world/'CityTileArchive.swift',terrain/'visual-context-selection/CityTerrainVisualSelection.swift',terrain/'visual-context-resource/CityTerrainVisualResource.swift',g/'RasterFixture.swift']
 # Keep the original raw binary16 decoder and strict X42 predicate helper.
 host=d/'host';gpu=d/'gpu'
 run('xcrun','--sdk','macosx','swiftc','-O','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',d/'cache',*sources,HERE/'HostChecks.swift','-o',host)
 run(host,g/'source.json',assets)
 run('xcrun','--sdk','macosx','swiftc','-O','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',d/'cache',*sources,
     pin(old/'RasterHalf.swift','c6e923f55427742e35c6d3d49c0c4c579354a9948570d7851ea7eb0e33ccb977'),
     pin(diag/'RasterDiagnostics.swift','f0b9019d68f88ab22808c6768ea362c03871a5632c7c522af1325e50a21310c1'),g/'AppleRasterChecks.swift','-o',gpu)
 run(gpu,g/'source.json',assets,d/'A-macosx.metallib',d/'B-macosx.metallib')
