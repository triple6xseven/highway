"""Actual iPhone SDK and offscreen Stage using same single GPU street owner."""
import importlib.util,json,platform,plistlib,re,shutil,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='5c7be17f4bb6a065b19b71428b6425a760f6d2c3d299eb0e1fb909bc126d93ca'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 overlay.need(platform.system()=='Darwin','actual Apple SDK required')
 owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
 files={p.name:p.read_bytes() for p in graph.iterdir()};overlay.need(overlay.digest(files)==EXPECTED and len(files)==295,'exact candidate source')
 build=load('build39',HERE.parent/'product-package/build.py')
 with tempfile.TemporaryDirectory(prefix='hwy-street-shared-apple-') as name:
  d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
  flags=manifest['default_flags']+['HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE']
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift')))
  print('ASHLEY_CITY_STREET_SHARED_IPHONEOS_PASS inputs=295 graphSHA='+EXPECTED+' activation=false physicalDevice=false',flush=True)
  rows,shader_rows,shader_paths=build.assembly.asset_and_shaders(owner,d)
  overlay.need(build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA and build.assembly.sha(build.assembly.canonical(shader_rows))==build.recipe.SHADER_SHA,'original package or shader drift')
  bundle=d/'CityProbe.bundle';res=bundle/'Contents/Resources';shutil.copytree(d/'package/UnifiedResources',res)
  (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.city-street-shared','CFBundleVersion':'1'}))
  street=owner/'native/ios/city-lab/frame/helios-product-street-x44'
  target=res/'CityStreetPlacements';target.mkdir()
  for fn,h in [('StreetPlacements.native.bin','e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960'),('StreetPlacementsManifest.v1.json','5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7')]:
   p=street/fn;overlay.need(overlay.sha(p.read_bytes())==h,'exact placement asset');shutil.copyfile(p,target/fn)
  for title,sources in shader_paths.items():
   airs=[]
   for i,s in enumerate(sources):
    a=d/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
   run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(title+'.metallib'))
  names={r['name'] for r in manifest['candidate']}
  overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
  include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityLandmarkDrawData.swift','CityLandmarksMetal.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift','NativeCityRelicProgress.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift'}
  overlay.need(len(include)==197 and include<=set(files),'actual offscreen source selection drift')
  selected=[]
  for n in sorted(include):
   p=graph/n
   if n=='CityX33PreviewResources.swift':
    s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=d/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
   selected.append(p)
  macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
  run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,HERE/'AppleStageChecks.swift','-o',d/'probe')
  result=subprocess.run([str(d/'probe'),str(bundle),str(target)],capture_output=True,text=True);print(result.stdout,end='',flush=True);print(result.stderr,file=sys.stderr,end='',flush=True);result.check_returncode()
  overlay.need(len(re.findall(r'^ASHLEY_CITY_STREET_SHARED_ACTUAL_STAGE_PASS device=.+ pixels=[1-9][0-9]* opaqueRows=[1-9][0-9]* pointRows=[1-9][0-9]* changed=[0-9]+ identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false$',result.stdout,re.M))==1,'actual Stage GPU proof missing')
if __name__=='__main__':main()
