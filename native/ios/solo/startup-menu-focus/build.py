"""Rebuild one same-bundle startup-only candidate, preserving original resources."""
import importlib.util,json,platform,re,subprocess,sys,tempfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3];OLD=HERE.parent/'product-package'
EXPECTED='74e4ccb7596e5e70b4097599d9fd1a96d96a5f51c979b82bf9593e1f0a2cad4e'
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def main():
 owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(platform.system()=='Darwin' and not out.exists() and REPO not in out.parents and owner not in out.parents,'actual Apple SDK and fresh output')
 head=subprocess.check_output(['git','-C',REPO,'rev-parse','HEAD'],text=True).strip()
 overlay.need(not subprocess.check_output(['git','-C',REPO,'status','--porcelain','--untracked-files=normal'],text=True).strip(),'clean exact checkout')
 old=load('build39',OLD/'build.py');recipe=old.recipe
 base_sha=recipe.SOURCE_SHA
 out.mkdir()
 with tempfile.TemporaryDirectory(prefix='hwy-menu-focus-package-') as name:
  d=Path(name);files,m,_,_=old.assembly.prepare(owner,d)
  base=old.hud.transform(old.settings.transform(old.menu.transform(files)))
  base=old.integrated.validate(base,base_sha)
  final=overlay.transform(base);digest=overlay.digest(final)
  overlay.need(len(final)==286 and digest==EXPECTED,'exact 286 graph')
  graph=d/'candidate';graph.mkdir()
  for n,b in final.items():(graph/n).write_bytes(b)
  inputs=sorted(graph.glob('*.swift'))
  rows,shader_rows,shader_paths=old.assembly.asset_and_shaders(owner,d)
  overlay.need(old.assembly.sha(old.assembly.canonical(rows))==recipe.RESOURCE_SHA and old.assembly.sha(old.assembly.canonical(shader_rows))==recipe.SHADER_SHA,'original Build39 assets and shaders')
  print('ASHLEY_NATIVE_MENU_FOCUS_GRAPH_PASS inputs=286 graphSHA='+digest+' activation=false',flush=True)
  defs=lambda fs:[v for f in fs for v in ('-D',f)]
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  for flags in [m['default_flags'],m['diagnostic_flags']]:
   old.assembly.run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*defs(flags),*inputs)
  print('ASHLEY_NATIVE_MENU_FOCUS_IPHONEOS_PASS inputs=286 graphSHA='+digest+' physicalDevice=false',flush=True)
  # GPU assets/helpers unchanged. Do not repeat the expensive prior offscreen
  # garage proof and do not claim new runtime evidence for a startup fix.
  libs={};libdir=d/'compiled';libdir.mkdir()
  for title,sources in shader_paths.items():
   airs=[]
   for i,source in enumerate(sources):
    p=libdir/f'{title}-{i}.air';old.assembly.run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',source,'-o',p);airs.append(p)
   output=libdir/(title+'.metallib');old.assembly.run('xcrun','--sdk','iphoneos','metallib',*airs,'-o',output)
   overlay.need(output.read_bytes()[:4]==b'MTLB','actual metallib required');libs[title]=output
  recipe.SOURCE_SHA=EXPECTED;recipe.VERSION='0.1.9';recipe.BUILD='40';recipe.IPA='Highway-Native-Lab-0.1.9-build40-menu-focus-unsigned.ipa';recipe.INNER='X44EngineeringBuildManifest.json'
  builder=owner/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py'
  text=recipe.build_source(builder.read_bytes(),head).replace('X44 same-bundle engineering candidate with separate offscreen verification','X44 same-bundle startup engineering candidate; prior unchanged renderer tested offscreen')
  namespace={'__file__':str(builder),'__name__':'x44_same_bundle_builder'};exec(compile(text,str(builder),'exec'),namespace)
  built=d/'app-build';built.mkdir();artifact=out/'unsigned'
  namespace['build'](built,inputs,m['default_flags'],d/'GeneratedPreviewAssets',libs,artifact)
  # Run unchanged independent archive verifier with these exact version and source constants.
  sys.modules['recipe']=recipe;sys.argv=[str(OLD/'verify-ipa.py'),str(owner),head,str(artifact)]
  exec(compile((OLD/'verify-ipa.py').read_text(),str(OLD/'verify-ipa.py'),'exec'),{'__file__':str(OLD/'verify-ipa.py'),'__name__':'__main__'})
  plan={'schema':1,'ashley_source':head,'owner_source':recipe.OWNER,'source_graph_sha256':digest,'swift_inputs':286,'bundle_id':recipe.BUNDLE,'version':recipe.VERSION,'build':recipe.BUILD,'resources':len(rows),'resource_inventory_sha256':recipe.RESOURCE_SHA,'metal_source_sha256':recipe.SHADER_SHA,'metal_library_plans':len(libs),'prior_offscreen_gpu_run':52603360797,'offscreen_gpu_verified_this_build':False,'runtime_verified':False,'physical_device_verified':False,'release_qualified':False,'linked':True,'ipa':True,'metal_compiled':True,'ipa_sha256':json.loads((artifact/'BUILD-MANIFEST.json').read_text())['ipa_sha256']}
  (out/'BuildPlan.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
  print('ASHLEY_NATIVE_MENU_FOCUS_IPA_PASS version=0.1.9 build=40 exactPreviousResources=true linked=true physicalDevice=false releaseQualified=false',flush=True)
if __name__=='__main__':main()
