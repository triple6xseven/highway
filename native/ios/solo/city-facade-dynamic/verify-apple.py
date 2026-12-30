"""Actual Apple SDK and real compute readback of original moving facade vertices."""
import hashlib,importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
owner,g,witness=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert platform.system()=='Darwin'
overlay=load('population_overlay',HERE.parent/'city-asterion-population/overlay.py')
files={p.name:p.read_bytes() for p in g.iterdir()}
assert len(files)==296 and overlay.digest(files)=='7aec9598cf3a530ff112b6f8407547ef5bd7fb754ac98b539e5831dcc43fc309'
assert hashlib.sha256(witness.read_bytes()).hexdigest()=='3e78509974e663508aea6987dec328ffbea8346872fc66a89c3ad1b5269fc21a'
new=HERE/'CityFacadeDynamic.swift';files[new.name]=new.read_bytes();digest=overlay.digest(files)
assert digest=='aac634fc39a870ad86bce9b9b0a67044a2c072e3ed2e3fc4222f58ac1d849eae'
package=load('build39',HERE.parent/'product-package/build.py')
compat=load('compat',HERE.parent/'metal-deployment-hotfix/compat.py')
with tempfile.TemporaryDirectory(prefix='hwy-facade-sdk-') as name:
 d=Path(name);_,manifest,*_=package.assembly.prepare(owner,d)
 flags=manifest['default_flags']+['HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE']
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(g.glob('*.swift')),new)
 print('ASHLEY_FACADE_DYNAMIC_IPHONEOS_PASS inputs=297 graphSHA='+digest+' activation=false physicalDevice=false',flush=True)
 src=owner/'native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal'
 assert hashlib.sha256(src.read_bytes()).hexdigest()=='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d'
 shader=d/'DynamicFacade.metal';shader.write_bytes(src.read_bytes()+b'\n'+(HERE/'DynamicVertex.metal.txt').read_bytes())
 for osname,minflag in [('iphoneos','-mios-version-min=16.0'),('macosx','-mmacosx-version-min=13.0')]:
  air=d/(osname+'.air');lib=d/(osname+'.metallib')
  run('xcrun','--sdk',osname,'metal','-std=metal3.0',minflag,'-fno-fast-math','-c',shader,'-o',air)
  run('xcrun','--sdk',osname,'metallib',air,'-o',lib)
  if osname=='iphoneos':
   n=compat.verify_metal(lib.read_bytes())
   print('ASHLEY_FACADE_DYNAMIC_METAL_TARGET_PASS ios=16.0 airTriples='+str(n)+' sha='+compat.sha(lib.read_bytes()),flush=True)
  else:
   test=d/'gpu'
   run('xcrun','--sdk','macosx','swiftc','-parse-as-library','-O',HERE/'GPUChecks.swift','-o',test)
   run(test,lib,witness)
