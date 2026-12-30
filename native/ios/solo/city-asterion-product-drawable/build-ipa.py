"""Actual Apple SDK, original Metal first-product frame, then same-bundle IPA.
The app includes explicit experimental expanded City, old City and Downhill.
No signing, physical iPhone claim or release activation outside that choice.
"""
import importlib.util,platform,subprocess,sys,tempfile,json,zipfile,stat
from pathlib import Path,PurePosixPath
import overlay
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3];OLD=HERE.parent/'product-package'
GRAPH='122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5'
RESOURCE='a2b836914998387533787c1be057d178d2fbec3a73fda57ffb0732774925b5df'
SHADER='389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 owner,g,registry,facades,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(platform.system()=='Darwin' and not out.exists() and owner not in out.parents and REPO not in out.parents,'actual Apple SDK and fresh isolated output')
 files={p.name:p.read_bytes() for p in g.iterdir()}
 overlay.need(len(files)==309 and overlay.digest(files)==GRAPH,'exact integrated graph')
 head=subprocess.check_output(['git','-C',REPO,'rev-parse','HEAD'],text=True).strip()
 overlay.need(not subprocess.check_output(['git','-C',REPO,'status','--porcelain','--untracked-files=normal'],text=True).strip(),'clean exact checkout')
 build=load('build39',OLD/'build.py');recipe=build.recipe
 compat=load('compat16',HERE.parent/'metal-deployment-hotfix/compat.py');plan=load('package_plan',HERE/'package-plan.py')
 with tempfile.TemporaryDirectory(prefix='hwy-asterion-product-') as name:
  d=Path(name);_,manifest,*_=build.assembly.prepare(owner,d)
  flags=manifest['default_flags']+[overlay.FLAG]
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(g.glob('*.swift')))
  print('ASHLEY_ASTERION_PRODUCT_IPHONEOS_PASS inputs=309 graphSHA='+GRAPH+' activation=explicitPreviewOnly physicalDevice=false',flush=True)
  rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)
  overlay.need(build.assembly.sha(build.assembly.canonical(rows))==recipe.RESOURCE_SHA and build.assembly.sha(build.assembly.canonical(old_shader))==recipe.SHADER_SHA,'original Build39 resource/shader receipt')
  prior=d/'old-facades'
  run(sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',prior)
  extra=plan.plan(owner,registry,facades,prior);full=plan.asset_rows(rows,extra);shader_paths,shader_rows=plan.shaders(owner,d,shader_paths)
  overlay.need(len(full)==94 and plan.sha(plan.canonical(full))==RESOURCE and len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER,'exact product asset/shader receipt')
  physical=d/'CityHeliosPhysicalAssetsX44';physical.mkdir()
  for name,b in extra.items():
   if name.startswith('CityHeliosPhysicalAssetsX44/'):(d/name).write_bytes(b)
  maclibs=d/'maclibs';maclibs.mkdir();ioslibs=d/'ioslibs';ioslibs.mkdir();count=0;compiled={}
  for title,sources in shader_paths.items():
   for osname,minflag,libdir in [('iphoneos','-mios-version-min=16.0',ioslibs),('macosx','-mmacosx-version-min=13.0',maclibs)]:
    airs=[]
    for j,source in enumerate(sources):
     air=d/f'{title}-{osname}-{j}.air';run('xcrun','--sdk',osname,'metal','-std=metal3.0',minflag,'-fno-fast-math','-c',source,'-o',air);airs.append(air)
    lib=libdir/(title+'.metallib');run('xcrun','--sdk',osname,'metallib',*airs,'-o',lib)
    if osname=='iphoneos':count+=compat.verify_metal(lib.read_bytes());compiled[title]=lib
  overlay.need(count==47 and len(compiled)==13,'actual Metal target inventory')
  print('ASHLEY_ASTERION_PRODUCT_METAL_TARGET_PASS libraries=13 ios=16.0 airTriples=47',flush=True)
  names={r['name'] for r in manifest['candidate']}
  overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
  include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityLandmarkDrawData.swift','CityLandmarksMetal.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift','NativeCityRelicProgress.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift','CityAsterionSourcePalette.swift','CityBiomeAir.swift','CityAsterionScenePacket.swift','CityAsterionSceneMetal.swift','CityAsterionParkedSort.swift','CityAsterionCorePacket.swift','CityAsterionDecoration.swift','CityFacadeDynamic.swift','CityBiomeAirMetal.swift','CityShelterLedger.swift','CityFirstPresentationGate.swift','CityDriveLaunchReceipt.swift','CityAsterionPresentationProof.swift','CityPracticeFrameEvents.swift'}
  overlay.need(include<=set(files),'actual offscreen source selection drift')
  selected=[]
  for n in sorted(include):
   p=g/n
   if n=='CityX33PreviewResources.swift':
    s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=d/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
   selected.append(p)
  macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
  run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,HERE/'AppleProductSmoke.swift','-o',d/'probe')
  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs)
  # Reuse the exact original single-target optimized builder. Only the
  # additive actual resource/library inventory and version are extended.
  recipe.SOURCE_SHA=GRAPH;recipe.RESOURCE_SHA=RESOURCE;recipe.SHADER_SHA=SHADER
  recipe.VERSION='0.1.12';recipe.BUILD='43';recipe.IPA='Highway-Native-Lab-0.1.12-build43-expanded-city-unsigned.ipa'
  builder=owner/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py'
  text=recipe.build_source(builder.read_bytes(),head)
  orig="base.LIBS=['Terrain','Traffic','Street','Player','Sky','default','Buildings','Skyline','Palm','Parked']"
  text=overlay.edit(text,orig,orig+"+['Landmarks','BuildingGlow','BiomeAir']")
  namespace={'__file__':str(builder),'__name__':'asterion_same_bundle_builder'};exec(compile(text,str(builder),'exec'),namespace)
  original=namespace['stage']
  def stage(work,legacy):
   root,prior_extra,prior_inventory=original(work,legacy)
   overlay.need(prior_inventory==rows,'unchanged original resource set')
   added=plan.write_assets(root,extra);combined=namespace['leaves'](root)
   overlay.need(combined==full,'new exact asset inventory')
   return root,prior_extra+added,combined
  namespace['stage']=stage
  out.mkdir();built=d/'app-build';built.mkdir();artifact=out/'unsigned'
  namespace['build'](built,sorted(g.glob('*.swift')),flags,d/'GeneratedPreviewAssets',compiled,artifact)
  old_delivery=recipe.delivery_source
  def delivery(raw):
   s=overlay.edit(old_delivery(raw),"len(m['resources'])==82","len(m['resources'])==94")
   return overlay.edit(s,"'Skyline','Palm','Parked'}","'Skyline','Palm','Parked','Landmarks','BuildingGlow','BiomeAir'}")
  recipe.delivery_source=delivery
  sys.modules['recipe']=recipe;sys.argv=[str(OLD/'verify-ipa.py'),str(owner),head,str(artifact)]
  exec(compile((OLD/'verify-ipa.py').read_text(),str(OLD/'verify-ipa.py'),'exec'),{'__file__':str(OLD/'verify-ipa.py'),'__name__':'__main__'})
  with zipfile.ZipFile(artifact/recipe.IPA) as z:
   embedded=sum(compat.verify_metal(z.read(compat.PREFIX+n+'.metallib')) for n in compiled)
   overlay.need(embedded==47 and len(z.namelist())==115 and all(not stat.S_ISLNK(i.external_attr>>16) for i in z.infolist()),'packaged Metal OS and exact 115 safe leaves')
  receipt={'schema':1,'ashley_source':head,'owner_source':recipe.OWNER,'source_graph_sha256':GRAPH,'swift_inputs':309,'bundle_id':recipe.BUNDLE,
     'version':recipe.VERSION,'build':recipe.BUILD,'resources':94,'resource_inventory_sha256':RESOURCE,'metal_source_sha256':SHADER,'metal_library_plans':13,'metal_air_target':'ios16.0',
     'expanded_city_scope':36,'legacy_city_retained':True,'native_menu_choice':'city/expanded-preview','actual_product_offscreen_first_frame':True,'physical_device_verified':False,
     'actual_drawable_verified':False,'runtime_verified':False,'release_qualified':False,'linked':True,'ipa':True,'metal_compiled':True,
     'ipa_sha256':json.loads((artifact/'BUILD-MANIFEST.json').read_text())['ipa_sha256']}
  (out/'BuildPlan.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
  print('ASHLEY_ASTERION_PRODUCT_IPA_PASS version=0.1.12 build=43 libraries=13 airTriples=47 resources=94 expandedScope=36 legacyCity=true actualDrawable=false physicalDevice=false releaseQualified=false',flush=True)
if __name__=='__main__':main()
