#!/usr/bin/env python3
"""Private SW205 actual Apple SDK / City Stage / Metal readback.
Usage: run.py [--check-plan] REPO OWNER BUILD54_GRAPH REGISTRY FACADES DAMAGE38 FULL_SOURCE_DIR STAGE205_DIR DRIVE205_DIR
No IPA, no product selector, no display or release admission.
"""
from pathlib import Path
import hashlib,sys,platform,subprocess,tempfile,json,importlib.util,os
sys.dont_write_bytecode=True
os.environ['PYTHONDONTWRITEBYTECODE']='1'
from probe import source,edit
HERE=Path(__file__).resolve().parent
GRAPH='2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f'
CANDIDATE='641f1543700c29222f2903f924d657aee08a6872907bfa185358d89c813de75c'
PIN='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
ROUTE='73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22'
ARCHIVE='273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8'
def sha(b):return hashlib.sha256(b).hexdigest()
def exact(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def load(name,p):
 s=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m

def main():
 check=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if check else sys.argv[1:]
 if len(args)!=9:raise SystemExit(__doc__)
 repo,owner,graph,registry,facades,damage,fullsource,stage,physical_fixture=map(lambda p:Path(p).resolve(),args)
 assert check or platform.system()=='Darwin','real Mac Metal required'
 assert owner.name=='owner','pinned assembly owner checkout'
 os.environ['RUNNER_TEMP']=str(owner.parent)
 solo=repo/'native/ios/solo';base=solo/'city-asterion-product-drawable'
 profilePath=solo/'city-stage-latency/apple-profile.py'
 exact(profilePath,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29')
 profile=load('stageProfile',profilePath)
 sys.path.insert(0,str(base));import overlay
 files={p.name:p.read_bytes() for p in graph.iterdir()};assert len(files)==343 and overlay.digest(files)==GRAPH,'exact Build54 graph'
 damage_bytes=exact(damage,'52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4')
 hb=exact(fullsource/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
 hj=exact(fullsource/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 exact(fullsource/'collision-source.json','cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48')
 exact(stage/'street-route.mjs','4bc2a4ba5d702489d08be9ac83e25549d1fbc577d6bbff1b9f8c899ed0cd71fb')
 exact(stage/'stage-overlay.py','f3cbb4ac62ab45641a685fe475b766febccd8cf7c416ac0591d8d287cba802d8')
 exact(stage/'visual-owners.py','dc94025fbff3ff77fece649a3d4f6792f98957ce7dcfd6434c8353f51db7661d')
 exact(physical_fixture/'export.py','f4484054388b6bf8b33c4eab754b52e8989ae126871d594a4ed9d67ca9f08ba0')
 exact(physical_fixture/'overlay.py','da15ddc928f65fe1b25900f6b4a235cc9db9ac9a1620a5c5bc74d6366f539283')
 assert subprocess.check_output(['node','-p','process.versions.node'],text=True).strip()=='24.24.0'
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse',PIN+':src'],text=True).strip()==TREE
 build=load('sw205Build',solo/'product-package/build.py');plan=load('sw205Plan',base/'package-plan.py')
 compat_path=solo/'metal-deployment-hotfix/compat.py';exact(compat_path,'a97c854d1b9faec6121b0a8e81a3ecee0b0da6892351c3ed4409f732ecb49fed')
 compat=load('sw205IOS16',compat_path)
 with tempfile.TemporaryDirectory(prefix='hwy-sw205-apple-') as name:
  d=Path(name);origin=d/'original';origin.mkdir()
  tar=subprocess.check_output(['git','-C',str(owner),'archive',PIN,'src'])
  run('tar','-xf','-','-C',origin,input=tar);(origin/'package.json').write_text('{"type":"module"}\n')
  route=d/'route.json';run('node',stage/'street-route.mjs',origin,route);exact(route,ROUTE)
  candidate=d/'sw205.json';run(sys.executable,physical_fixture/'export.py',fullsource/'collision-source.json',damage,fullsource/'height.bin',candidate);exact(candidate,ARCHIVE)
  run(sys.executable,stage/'visual-owners.py',fullsource/'collision-source.json',owner/'native/ios/city-lab/frame/helios-product-street-x44')
  patch=d/'private-overlay';run(sys.executable,HERE/'metal-overlay.py',graph,stage/'stage-overlay.py',physical_fixture/'overlay.py',patch)
  def merged(n):return patch/n if (patch/n).is_file() else graph/n
  merged_files={n:merged(n).read_bytes() for n in files};assert overlay.digest(merged_files)==CANDIDATE
  changed=sorted(n for n,v in merged_files.items() if v!=files[n]);assert len(changed)==9
  _,manifest,*_=build.assembly.prepare(owner,d)
  flags=manifest['default_flags']+[overlay.FLAG,'HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']
  rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)
  assert build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA
  assert build.assembly.sha(build.assembly.canonical(old_shader))==build.recipe.SHADER_SHA
  prior=d/'old-facades';run(sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',prior)
  extra=plan.plan(owner,registry,facades,prior);extra['CityHeliosPhysicalAssetsX44/terrain-asterion-38.json']=damage_bytes
  full=plan.asset_rows(rows,extra);shader_paths,shader_rows=plan.shaders(owner,d,shader_paths)
  assert len(full)==95 and plan.sha(plan.canonical(full))==profile.RESOURCE
  assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==profile.SHADER
  physical=d/'CityHeliosPhysicalAssetsX44';physical.mkdir()
  for n,b in extra.items():
   if n.startswith('CityHeliosPhysicalAssetsX44/'):(d/n).write_bytes(b)
  hp=d/'CityFullHeightStoreV1';hp.mkdir();(hp/'height.bin').write_bytes(hb);(hp/'height.json').write_bytes(hj)
  names={r['name'] for r in manifest['candidate']};assert len(names)==192 and build.gpu.EXCLUDED<=names
  additional=set('CityMechanicalConfigurationX44.swift NativeGarageInitialAppearance.swift CityBuildingGlowOrder.swift CityBuildingGlowFrameMetal.swift CityBuildingGlowMetal.swift CityLandmarkDrawData.swift CityLandmarksMetal.swift NativeRelicHunt.swift NativeRelicCatalog.generated.swift NativeRelicDrawPlan.swift NativeCityRelicProgress.swift CityHeliosProductBindingX44.swift CityX44StreetPlacements.swift CityStreetSharedPacket.swift CityAsterionSourcePalette.swift CityBiomeAir.swift CityAsterionScenePacket.swift CityAsterionSceneMetal.swift CityAsterionParkedSort.swift CityAsterionCorePacket.swift CityAsterionDecoration.swift CityFacadeDynamic.swift CityBiomeAirMetal.swift CityShelterLedger.swift CityFirstPresentationGate.swift CityDriveLaunchReceipt.swift CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift CityRouteStopEvidence.swift NativeCityMap.swift NativeCityMapSource.generated.swift TidalAirControls.swift TidalFlightTyres.swift TidalSignedMotion.swift'.split())
  include=(names-build.gpu.EXCLUDED)|additional;assert include<=set(files)
  selected=[]
  for n in sorted(include):
   p=merged(n)
   if n=='CityX33PreviewResources.swift':
    p=d/n;p.write_text(edit(merged(n).read_text(),build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n'))
   selected.append(p)
  generated=d/'AppleSW205Probe.swift';generated.write_text(source(repo))
  testFlags=['HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_CITY_STAGE_SW205_METAL']
  print('SW205_APPLE_PLAN_PASS '+json.dumps({'baseline':GRAPH,'privateTestGraph':CANDIDATE,'route':ROUTE,'archive':ARCHIVE,'resourcePlan':profile.RESOURCE,'shaderPlan':profile.SHADER,'macSwift':len(selected),'iosSwift':len(files),'probeSHA':sha(generated.read_bytes()),'changed':changed,'rendererChanged':False,'shippingGateChanged':False},sort_keys=True),flush=True)
  if check:
   # Linux syntax/assembly only. No Apple SDK or Metal-runtime claim.
   run(os.environ.get('SWIFTC','swiftc'),'-frontend','-parse',*[x for f in testFlags for x in ('-D',f)],generated,*[merged(n) for n in changed]);return
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  # This is the one private SW205 graph, not the Build55 product gate or IPA.
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'ios-cache',*[x for f in flags+testFlags for x in ('-D',f)],*[merged(n) for n in sorted(files)])
  print('SW205_IPHONEOS_SDK_PASS privateGraph=true sourceFiles=343 target=arm64-apple-ios16.0 noIPA=true physicalDevice=false',flush=True)
  maclibs=d/'maclibs';maclibs.mkdir();checkedAIR=0
  for title,sources in shader_paths.items():
   for target in ('iphoneos','macosx'):
    airs=[];minflag='-mios-version-min=16.0' if target=='iphoneos' else '-mmacosx-version-min=13.0'
    for j,src in enumerate(sources):
     air=d/f'{title}-{target}-{j}.air';run('xcrun','--sdk',target,'metal','-std=metal3.0',minflag,'-fno-fast-math','-c',src,'-o',air);airs.append(air)
    lib=(d/(title+'-iphoneos.metallib')) if target=='iphoneos' else maclibs/(title+'.metallib')
    run('xcrun','--sdk',target,'metallib',*airs,'-o',lib)
    if target=='iphoneos':checkedAIR+=compat.verify_metal(lib.read_bytes())
  print(f'SW205_IPHONEOS_METAL_COMPILE_PASS originalCityLibraries={len(shader_paths)} checkedAIR={checkedAIR} minIOS=16.0',flush=True)
  macFlags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+testFlags
  run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macFlags for x in ('-D',f)],*selected,generated,'-o',d/'probe')
  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,candidate,route)
if __name__=='__main__':main()
