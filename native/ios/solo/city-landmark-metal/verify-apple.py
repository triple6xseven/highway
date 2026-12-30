"""Actual Apple SDK, original fixture raster, and optional real Stage draw."""
import importlib.util,json,platform,plistlib,re,shutil,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='b9dde330c0b68c6dc31e5d07fe9a2be68285eaea77c7fac39bd3ea1f68db0f36'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 overlay.need(platform.system()=='Darwin','actual Apple SDK required')
 owner,graph,witness=map(lambda p:Path(p).resolve(),sys.argv[1:])
 files={p.name:p.read_bytes() for p in graph.iterdir()};overlay.need(overlay.digest(files)==EXPECTED and len(files)==291,'exact candidate source')
 build=load('build39',HERE.parent/'product-package/build.py')
 with tempfile.TemporaryDirectory(prefix='hwy-landmark-apple-') as name:
  d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
  flags=manifest['default_flags'];sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift')))
  print('ASHLEY_CITY_LANDMARK_IPHONEOS_PASS inputs=291 graphSHA='+EXPECTED+' runtime=false physicalDevice=false',flush=True)
  rows,shader_rows,shader_paths=build.assembly.asset_and_shaders(owner,d)
  overlay.need(build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA and build.assembly.sha(build.assembly.canonical(shader_rows))==build.recipe.SHADER_SHA,'original package or shader drift')
  bundle=d/'CityProbe.bundle';res=bundle/'Contents/Resources';shutil.copytree(d/'package/UnifiedResources',res)
  (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.city-landmark','CFBundleVersion':'1'}))
  frame=owner/'native/ios/city-lab/frame';g=frame/'helios-product-glow-x42'
  for path,source,hash in [('CityBuildingGlow/BuildingGlow.native.bin',g/'BuildingGlow.native.bin','e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764'),('CityBuildingGlow/BuildingGlowManifest.v1.json',g/'BuildingGlowManifest.v1.json','3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25'),('CityLandmarks/AssetPack.v1.json',frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json','8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')]:
   dest=res/path;overlay.need(not dest.exists() and overlay.sha(source.read_bytes())==hash,'authentic candidate asset '+path)
   dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,dest)
  shader=HERE/'CityLandmarks.metal';facade=shader_paths['Buildings'][0]
  overlay.need(overlay.sha(facade.read_bytes())=='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d','original shared facade shader drift')
  overlay.need(overlay.sha(shader.read_bytes())=='c29b806f1bcdf1c22c7e6245f0fc701afb43c7c174d278c91a2e60eea7236fcf','landmark shader drift')
  shader_paths['CityLandmarks']=[shader]
  for title,sources in shader_paths.items():
   airs=[]
   for i,s in enumerate(sources):
    a=d/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
   run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(title+'.metallib'))
  air=d/'landmark-ios.air';lib=d/'landmark-ios.metallib'
  run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',shader,'-o',air)
  run('xcrun','--sdk','iphoneos','metallib',air,'-o',lib)
  overlay.need(lib.read_bytes()[:4]==b'MTLB','actual iPhoneOS metallib')
  print('ASHLEY_CITY_LANDMARK_PACKAGE_PASS leaves=85 extraBytes=141905 originalFacade=true iosMetallib=true activation=false',flush=True)
  names={r['name'] for r in manifest['candidate']}
  overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
  include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityLandmarkDrawData.swift','CityLandmarksMetal.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift'}
  overlay.need(len(include)==193 and include<=set(files),'actual offscreen source selection drift')
  selected=[]
  for n in sorted(include):
   p=graph/n
   if n=='CityX33PreviewResources.swift':
    s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=d/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
   selected.append(p)
  # Use actual recorded cameras/geometry for a small representative fixture,
  # not edited views or synthetic mesh placements.
  allrows=json.loads(witness.read_text());overlay.need(len(allrows)==1202,'original source witness')
  chosen=[]
  for trace in sorted({r['trace'] for r in allrows}):
   for lane in ('rail','relic'):
    v=[r for r in allrows if r['trace']==trace and r[lane]['count']>0]
    if v:
     for i in sorted({0,len(v)//4,len(v)//2,3*len(v)//4,len(v)-1}):
      if v[i] not in chosen:chosen.append(v[i])
  overlay.need(6<=len(chosen)<=20,'representative original source views')
  fixture=d/'fixture.json';fixture.write_text(json.dumps(chosen))
  macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_CITY_LANDMARK_METAL_TEST']
  run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,HERE/'AppleLandmarkChecks.swift','-o',d/'probe')
  result=subprocess.run([str(d/'probe'),str(bundle), str(fixture)],capture_output=True,text=True);print(result.stdout,end='',flush=True);print(result.stderr,file=sys.stderr,end='',flush=True);result.check_returncode()
  overlay.need(len(re.findall(r'^ASHLEY_CITY_LANDMARK_APPLE_FIXTURE_PASS views=[1-9][0-9]* railFrames=[1-9][0-9]* relicFrames=[1-9][0-9]* railPixels=[1-9][0-9]* relicPixels=[1-9][0-9]* originalFacade=true physicalDevice=false$',result.stdout,re.M))==1,'actual original mesh raster proof missing')
  overlay.need(len(re.findall(r'^ASHLEY_CITY_LANDMARK_ACTUAL_STAGE_PASS device=.+ pixels=[1-9][0-9]* rail=[0-9]+ relic=[0-9]+ changed=[0-9]+ identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false$',result.stdout,re.M))==1,'actual optional shared Stage receipt missing')
if __name__=='__main__':main()
