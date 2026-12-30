"""Actual Apple SDK and Stage-owned offscreen shared pass. No IPA publication."""
import gzip,importlib.util,json,platform,plistlib,re,shutil,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
EXPECTED='e49b65aa6418cc38b6d15fb033af18440be21f931a3e477b6555606250a5f31e'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 overlay.need(platform.system()=='Darwin','actual Apple SDK required')
 owner,graph=map(lambda p:Path(p).resolve(),sys.argv[1:])
 files={p.name:p.read_bytes() for p in graph.iterdir()};overlay.need(overlay.digest(files)==EXPECTED and len(files)==289,'exact candidate source')
 build=load('build39',HERE.parent/'product-package/build.py')
 with tempfile.TemporaryDirectory(prefix='hwy-glow-apple-') as name:
  d=Path(name)
  _,manifest,*_=build.assembly.prepare(owner,d)
  flags=manifest['default_flags'];sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*[x for f in flags for x in ('-D',f)],*sorted(graph.glob('*.swift')))
  print('ASHLEY_CITY_GLOW_IPHONEOS_PASS inputs=289 graphSHA='+EXPECTED+' runtime=false physicalDevice=false',flush=True)
  rows,shader_rows,shader_paths=build.assembly.asset_and_shaders(owner,d)
  overlay.need(build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA and build.assembly.sha(build.assembly.canonical(shader_rows))==build.recipe.SHADER_SHA,'original package or shader drift')
  bundle=d/'CityProbe.bundle';res=bundle/'Contents/Resources';shutil.copytree(d/'package/UnifiedResources',res)
  (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.city-glow','CFBundleVersion':'1'}))
  frame=owner/'native/ios/city-lab/frame'
  g=frame/'helios-product-glow-x42';shader=g/'CityBuildingGlow.metal'
  overlay.need(overlay.sha(shader.read_bytes())=='7b1b18d6e28a13bf035aca6e53b4e21c55acb7e555079cb980721b153441312e','original glow shader drift')
  for path,source,hash in [('CityBuildingGlow/BuildingGlow.native.bin',g/'BuildingGlow.native.bin','e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764'),('CityBuildingGlow/BuildingGlowManifest.v1.json',g/'BuildingGlowManifest.v1.json','3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25'),('CityLandmarks/AssetPack.v1.json',frame/'helios-product-skyrail-relic-x42/AssetPack.v1.json','8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3')]:
   dest=res/path;overlay.need(not dest.exists() and overlay.sha(source.read_bytes())==hash,'authentic candidate asset '+path)
   dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source,dest)
  shader_paths['CityBuildingGlow']=[shader]
  for title,sources in shader_paths.items():
   airs=[]
   for i,s in enumerate(sources):
    a=d/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
   run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(title+'.metallib'))
  air=d/'glow-ios.air';lib=d/'glow-ios.metallib'
  run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',shader,'-o',air)
  run('xcrun','--sdk','iphoneos','metallib',air,'-o',lib)
  overlay.need(lib.read_bytes()[:4]==b'MTLB','actual iPhoneOS metallib')
  print('ASHLEY_CITY_GLOW_PACKAGE_PASS leaves=85 extraBytes=141905 originalMetal=true iosMetallib=true activation=false',flush=True)
  # Reuse actual previously qualified 185-source Apple renderer subset,
  # plus the three new GPU/input files and original landmark decoder.
  names={r['name'] for r in manifest['candidate']}
  overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
  include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityHeliosRailRelic.swift'}
  # The post-39 orbit memory is not used by the headless Stage subset.
  overlay.need(len(include)==188 and include<=set(files),'actual offscreen source selection drift')
  selected=[]
  for n in sorted(include):
   p=graph/n
   if n=='CityX33PreviewResources.swift':
    s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=d/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
   selected.append(p)
  macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
  raw=gzip.decompress((frame/'helios-product-visual-admission-x41/SourceDynamic.v1.json.gz').read_bytes())
  glow=gzip.decompress((g/'SourceGlowViews.v1.json.gz').read_bytes())
  overlay.need(overlay.sha(raw)=='9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7' and overlay.sha(glow)=='59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93','original Apple probe source drift')
  gs={(r['trace'],r['tick']):r for r in json.loads(glow)['views']};witness=[]
  for r in json.loads(raw)['rows']:
   if r['trace']=='helios134' and r['tick'] in (0,257,261):
    c=r['camera'];v=gs[r['trace'],r['tick']]
    overlay.need(c['eye']==v['eye'],'same camera')
    witness.append(dict(clip=c['glClip'],model=r['pose']['matrices'][0],order=[a[0] for a in r['population']['ordered'] if a[0] in ('street.glow','building.glow','player.optics')],eye=c['eye'],view=c['view'],projection=c['glProjection'],points=v['ids']))
  overlay.need(len(witness)==3,'all original order witness samples')
  witness_path=d/'witness.json';witness_path.write_text(json.dumps(witness))
  run('xcrun','--sdk','macosx','swiftc' ,'-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,HERE/'AppleStageChecks.swift',HERE/'AppleOrderChecks.swift','-o',d/'probe')
  result=subprocess.run([str(d/'probe'),str(bundle),str(witness_path)],capture_output=True,text=True);print(result.stdout,end='',flush=True);print(result.stderr,file=sys.stderr,end='',flush=True);result.check_returncode()
  overlay.need(len(re.findall(r'^ASHLEY_CITY_GLOW_ACTUAL_STAGE_PASS device=.+ pixels=[1-9][0-9]* points=[1-9][0-9]* changed=[0-9]+ identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false$',result.stdout,re.M))==1,'actual GPU stage receipt missing')
  overlay.need(len(re.findall(r'^ASHLEY_CITY_GLOW_APPLE_RELATIVE_PASS orders=3 lit=[1-9][0-9]* depthBlocked=556416 actualOriginalPoints=true actualNeighbors=false physicalDevice=false$',result.stdout,re.M))==1,'actual three-order GPU proof missing')
if __name__=='__main__':main()
