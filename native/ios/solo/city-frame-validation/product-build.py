"""Build the next single-bundle native engineering IPA only after the actual
moving City Metal route passes. All existing 82 resources and shader sources
remain exact; two original Street catalogue leaves are added."""
import importlib.util,json,platform,subprocess,sys,tempfile,zipfile
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3];OLD=HERE.parent/'product-package'
GRAPH='4198a24e218145aebd990c3e100f387837e7ea428c655d711e08825b712d501a'
RESOURCE='5e04613cd46bbe2915082f3226a2298f4d3c39daed4f3288f7fbdb93f810d26d'
PLACEMENTS={'StreetPlacements.native.bin':(705752,'e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960'),'StreetPlacementsManifest.v1.json':(985,'5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7')}
def load(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
def main():
 owner,graph,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
 overlay.need(platform.system()=='Darwin' and not out.exists() and REPO not in out.parents and owner not in out.parents,'actual SDK and fresh output')
 overlay.need(len(list(graph.glob('*.swift')))==297 and overlay.digest({p.name:p.read_bytes() for p in graph.iterdir()})==GRAPH,'exact candidate graph')
 head=subprocess.check_output(['git','-C',REPO,'rev-parse','HEAD'],text=True).strip()
 overlay.need(not subprocess.check_output(['git','-C',REPO,'status','--porcelain','--untracked-files=normal'],text=True).strip(),'clean exact checkout')
 old=load('build39',OLD/'build.py');recipe=old.recipe;compat=load('metal16',HERE.parent/'metal-deployment-hotfix/compat.py');gpu=load('moving',HERE/'moving-gpu.py')
 def place(root):
  source=owner/'native/ios/city-lab/frame/helios-product-street-x44';dest=root/'CityStreetPlacements';dest.mkdir()
  for n,(count,sha) in PLACEMENTS.items():
   p=source/n;b=p.read_bytes();overlay.need(not p.is_symlink() and len(b)==count and overlay.sha(b)==sha,'original placement bytes '+n)
   (dest/n).write_bytes(b)
 with tempfile.TemporaryDirectory(prefix='hwy-city-42-') as name:
  d=Path(name);_,m,*_=old.assembly.prepare(owner,d)
  rows,shader_rows,shader_paths=old.assembly.asset_and_shaders(owner,d)
  overlay.need(old.assembly.sha(old.assembly.canonical(rows))==recipe.RESOURCE_SHA and old.assembly.sha(old.assembly.canonical(shader_rows))==recipe.SHADER_SHA,'original Build39 assets/shaders')
  full=dict(rows)
  for n,(count,sha) in PLACEMENTS.items():full['CityStreetPlacements/'+n]={'bytes':count,'sha256':sha}
  overlay.need(len(full)==84 and old.assembly.sha(old.assembly.canonical(full))==RESOURCE,'exact 84-resource receipt')
  inputs=sorted(graph.glob('*.swift'));defs=lambda fs:[v for f in fs for v in ('-D',f)]
  sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
  # Default/diagnostic app flags stay as before: no expanded physical
  # preview or unqualified relic, facade, air, wet or lens activation.
  for flags in [m['default_flags'],m['diagnostic_flags']]:
   old.assembly.run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'sdk-cache',*defs(flags),*inputs)
  print('ASHLEY_CITY_PLAYABLE_IPHONEOS_PASS inputs=297 graphSHA='+GRAPH+' physicalDevice=false',flush=True)
  gpu.apple(d,graph,m,rows,shader_paths,old,place)
  libs={};libdir=d/'compiled';libdir.mkdir();triples=0
  for title,sources in shader_paths.items():
   airs=[]
   for i,source in enumerate(sources):
    p=libdir/f'{title}-{i}.air';old.assembly.run('xcrun','--sdk','iphoneos','metal','-std=metal3.0','-mios-version-min=16.0','-fno-fast-math','-c',source,'-o',p);airs.append(p)
   output=libdir/(title+'.metallib');old.assembly.run('xcrun','--sdk','iphoneos','metallib',*airs,'-o',output)
   triples+=compat.verify_metal(output.read_bytes());libs[title]=output
  overlay.need(set(libs)==compat.LIBS and triples==37,'all original Metal libraries target iOS16')
  recipe.SOURCE_SHA=GRAPH;recipe.RESOURCE_SHA=RESOURCE;recipe.VERSION='0.1.11';recipe.BUILD='42';recipe.IPA='Highway-Native-Lab-0.1.11-build42-city-unsigned.ipa'
  builder=owner/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py'
  text=recipe.build_source(builder.read_bytes(),head)
  namespace={'__file__':str(builder),'__name__':'x44_same_bundle_builder'};exec(compile(text,str(builder),'exec'),namespace)
  original=namespace['stage']
  def stage(work,legacy):
   root,extra,prior=original(work,legacy)
   overlay.need(prior==rows,'unchanged original resource set')
   place(root);combined=namespace['leaves'](root)
   overlay.need(combined==full,'new exact asset inventory')
   return root,extra+['CityStreetPlacements'],combined
  namespace['stage']=stage
  out.mkdir();built=d/'app-build';built.mkdir();artifact=out/'unsigned'
  namespace['build'](built,inputs,m['default_flags'],d/'GeneratedPreviewAssets',libs,artifact)
  old_delivery=recipe.delivery_source
  recipe.delivery_source=lambda raw:overlay.edit(old_delivery(raw),"len(m['resources'])==82","len(m['resources'])==84")
  sys.modules['recipe']=recipe;sys.argv=[str(OLD/'verify-ipa.py'),str(owner),head,str(artifact)]
  exec(compile((OLD/'verify-ipa.py').read_text(),str(OLD/'verify-ipa.py'),'exec'),{'__file__':str(OLD/'verify-ipa.py'),'__name__':'__main__'})
  with zipfile.ZipFile(artifact/recipe.IPA) as z:
   embedded=sum(compat.verify_metal(z.read(compat.PREFIX+n+'.metallib')) for n in libs)
   overlay.need(embedded==37 and len(z.namelist())==102,'independent packaged Metal OS/leaf inventory')
  plan={'schema':1,'ashley_source':head,'owner_source':recipe.OWNER,'source_graph_sha256':GRAPH,'swift_inputs':297,'bundle_id':recipe.BUNDLE,'version':recipe.VERSION,'build':recipe.BUILD,'resources':84,'resource_inventory_sha256':RESOURCE,'metal_source_sha256':recipe.SHADER_SHA,'metal_library_plans':10,'metal_air_target':'ios16.0','full_street':True,'expanded_physics':False,'moving_offscreen_gpu_frames':192,'runtime_verified':False,'physical_device_verified':False,'release_qualified':False,'linked':True,'ipa':True,'metal_compiled':True,'ipa_sha256':json.loads((artifact/'BUILD-MANIFEST.json').read_text())['ipa_sha256']}
  (out/'BuildPlan.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
  print('ASHLEY_CITY_PLAYABLE_IPA_PASS version=0.1.11 build=42 libraries=10 airTriples=37 resources=84 fullStreet=true physicalDevice=false releaseQualified=false',flush=True)
if __name__=='__main__':main()
