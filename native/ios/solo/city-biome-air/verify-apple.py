"""Actual Apple SDK, iOS 16 Metal and actual transparent point GPU readback."""
import hashlib,importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
owner,g,witness=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert platform.system()=='Darwin'
overlay=load('air_overlay',HERE/'overlay.py')
files={p.name:p.read_bytes() for p in g.iterdir()}
assert len(files)==299 and overlay.digest(files)=='51193e4691981b93d524a32b7c6f9da94048f13fcb4e8a2d4e76e31e475513ae'
assert hashlib.sha256(witness.read_bytes()).hexdigest()=='c1e448c71acc9e234c111920557a52fc77c682c5be6f1f42bd504eacfa418458'
package=load('build39',HERE.parent/'product-package/build.py')
compat=load('compat',HERE.parent/'metal-deployment-hotfix/compat.py')
with tempfile.TemporaryDirectory(prefix='hwy-air-sdk-') as name:
 d=Path(name);_,manifest,*_=package.assembly.prepare(owner,d)
 flags=manifest['default_flags']+['HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE']
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(g.glob('*.swift')))
 print('ASHLEY_BIOME_AIR_IPHONEOS_PASS inputs=299 graphSHA='+overlay.digest(files)+' activation=false physicalDevice=false',flush=True)
 for osname,minflag in [('iphoneos','-mios-version-min=16.0'),('macosx','-mmacosx-version-min=13.0')]:
  air=d/(osname+'.air');lib=d/(osname+'.metallib')
  run('xcrun','--sdk',osname,'metal','-std=metal3.0',minflag,'-fno-fast-math','-c',HERE/'CityBiomeAir.metal','-o',air)
  run('xcrun','--sdk',osname,'metallib',air,'-o',lib)
  if osname=='iphoneos':
   n=compat.verify_metal(lib.read_bytes())
   print('ASHLEY_BIOME_AIR_METAL_TARGET_PASS ios=16.0 airTriples='+str(n)+' sha='+compat.sha(lib.read_bytes()),flush=True)
  else:
   test=d/'gpu'
   run('xcrun','--sdk','macosx','swiftc','-parse-as-library','-O',HERE/'GPUChecks.swift','-o',test)
   run(test,lib,witness)
