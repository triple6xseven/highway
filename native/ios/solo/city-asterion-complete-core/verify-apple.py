"""Actual expanded Stage with existing native GPU owners at iPhone viewport.
No shipping/drawable availability claim, and the old wet gate stays failed."""
import importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='cbda81b9e53b24e44a9d7379378d04531d3e95128a721505e994b219f205ce13'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
owner,g,registry,facades=map(lambda p:Path(p).resolve(),sys.argv[1:])
overlay.need(platform.system()=='Darwin','actual Apple SDK required')
files={p.name:p.read_bytes() for p in g.iterdir()}
overlay.need(len(files)==303 and overlay.digest(files)==EXPECTED,'exact 303 graph')
build=load('build39',HERE.parent/'product-package/build.py');compat=load('compat16',HERE.parent/'metal-deployment-hotfix/compat.py')
with tempfile.TemporaryDirectory(prefix='hwy-asterion-scene-sdk-') as name:
 d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
 flags=manifest['default_flags']
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(g.glob('*.swift')))
 print('ASHLEY_ASTERION_CORE_IPHONEOS_PASS inputs=303 graphSHA='+EXPECTED+' activation=false physicalDevice=false',flush=True)
 rows,shader_rows,shader_paths=build.assembly.asset_and_shaders(owner,d)
 overlay.need(build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA and build.assembly.sha(build.assembly.canonical(shader_rows))==build.recipe.SHADER_SHA,'original resource and shader drift')
 physical=d/'CityHeliosPhysicalAssetsX44';physical.mkdir()
 world=owner/'native/ios/city-lab/world';lane=world/'helios-product-expansion-x44'
 for p,n,h in [(lane/'terrain-asterion-36.json','terrain-asterion-36.json','d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055'),(registry,'traffic-registry.json','913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),(world/'traffic-only-terrain-x36/traffic-only-elevation.bin','traffic-only-elevation.bin','b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9')]:
  b=p.read_bytes();overlay.need(overlay.sha(b)==h,'physical asset drift '+n);(physical/n).write_bytes(b)
 oldfacades=d/'old-facades'
 run(sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',oldfacades)
 for n,h in [('AsterionFacadeReceipt.json','1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c'),('AsterionFacades.native.bin','28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166')]:
  overlay.need(overlay.sha((facades/n).read_bytes())==h,'actual facade asset drift')
 libs=d/'libs';libs.mkdir();count=0
 for title in ('Terrain','Buildings','Traffic','Street','Skyline','Player','Sky','Palm','Parked','default'):
  for osname,minflag in [('iphoneos','-mios-version-min=16.0'),('macosx','-mmacosx-version-min=13.0')]:
   airs=[]
   for i,source in enumerate(shader_paths[title]):
    air=d/f'{title}-{osname}-{i}.air';run('xcrun','--sdk',osname,'metal','-std=metal3.0',minflag,'-fno-fast-math','-c',source,'-o',air);airs.append(air)
   lib=libs/(title+'.metallib') if osname=='macosx' else d/(title+'-ios.metallib')
   run('xcrun','--sdk',osname,'metallib',*airs,'-o',lib)
   if osname=='iphoneos':count+=compat.verify_metal(lib.read_bytes())
 print('ASHLEY_ASTERION_CORE_METAL_TARGET_PASS libraries=10 ios=16.0 airTriples='+str(count),flush=True)
 names={r['name'] for r in manifest['candidate']}
 overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
 include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityLandmarkDrawData.swift','CityLandmarksMetal.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift','NativeCityRelicProgress.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift','CityAsterionSourcePalette.swift','CityBiomeAir.swift','CityAsterionScenePacket.swift','CityAsterionSceneMetal.swift','CityAsterionParkedSort.swift','CityAsterionCorePacket.swift'}
 overlay.need(len(include)==203 and include<=set(files),'actual offscreen source selection drift')
 selected=[]
 for n in sorted(include):
  p=g/n
  if n=='CityX33PreviewResources.swift':
   s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=d/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
  selected.append(p)
 macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,HERE/'AppleCoreChecks.swift','-o',d/'probe')
 run(d/'probe',d/'GeneratedPreviewAssets',physical,oldfacades,facades,owner,libs)
