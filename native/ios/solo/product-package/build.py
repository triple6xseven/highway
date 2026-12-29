#!/usr/bin/env python3
"""Generate and optionally link the exact single Native Lab engineering build.
Host preflight is source/resource only. Apple build creates an unsigned lab
artifact with explicit unqualified provenance; never publishes or signs.
"""
import argparse,importlib.util,json,platform,re,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3]
def load(name,p):
 s=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
assembly=load('product_assembly',HERE.parent/'product-integration/assemble.py');menu=load('menu_overlay',HERE.parent/'product-menu/overlay.py');recipe=load('candidate_recipe',HERE/'recipe.py')

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('output',type=Path);p.add_argument('--apple-build',action='store_true');a=p.parse_args()
 x=a.owner.resolve();requested=a.output.absolute();recipe.need(not requested.exists() and not requested.is_symlink() and requested.parent.is_dir(),'fresh isolated output required');out=requested.parent.resolve()/requested.name
 recipe.need(REPO not in out.parents and x not in out.parents,'output outside both checkouts')
 head=subprocess.check_output(['git','-C',str(REPO),'rev-parse','HEAD'],text=True).strip();recipe.need(bool(re.fullmatch('[0-9a-f]{40}',head)),'exact source revision')
 if a.apple_build:
  recipe.need(platform.system()=='Darwin','actual Apple SDK required; no host binary substitution')
  recipe.need(not subprocess.check_output(['git','-C',str(REPO),'status','--porcelain','--untracked-files=normal'],text=True).strip(),'build requires clean exact Ashley checkout')
 out.mkdir()
 with tempfile.TemporaryDirectory(prefix='hwy-native-package-') as name:
  work=Path(name);files,m,_,_=assembly.prepare(x,work)
  recipe.need(assembly.sha(assembly.canonical({n:recipe.sha(b) for n,b in files.items()}))==assembly.EXPECTED282,'wrong prior graph')
  final=menu.transform(files);digest=assembly.sha(assembly.canonical({n:recipe.sha(b) for n,b in final.items()}))
  recipe.need(len(final)==283 and digest==recipe.SOURCE_SHA,'exact live-menu graph drift')
  graph=work/'candidate';graph.mkdir();inputs=[]
  for n,b in sorted(final.items()):
   f=graph/n;f.write_bytes(b);inputs.append(f)
  rows,shader_rows,shader_paths=assembly.asset_and_shaders(x,work)
  recipe.need(assembly.sha(assembly.canonical(rows))==recipe.RESOURCE_SHA and assembly.sha(assembly.canonical(shader_rows))==recipe.SHADER_SHA,'asset/shader receipt drift')
  builder=x/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py';raw=builder.read_bytes();recipe.need(not builder.is_symlink(),'symlink builder')
  text=recipe.build_source(raw,head)
  verify_path='native/ios/city-lab/app/startup-fix-x35/verify-delivery.py'
  verify_bytes=subprocess.check_output(['git','-C',str(x),'show',recipe.REFERENCE+':'+verify_path]);recipe.delivery_source(verify_bytes)
  plan={'schema':1,'ashley_source':head,'owner_source':recipe.OWNER,'source_graph_sha256':digest,'swift_inputs':len(inputs),'default_flags':m['default_flags'],'diagnostic_flags':m['diagnostic_flags'],'bundle_id':recipe.BUNDLE,'version':recipe.VERSION,'build':recipe.BUILD,'resources':len(rows),'resource_bytes':sum(r['bytes'] for r in rows.values()),'resource_inventory_sha256':recipe.RESOURCE_SHA,'metal_library_plans':len(shader_rows),'metal_source_sha256':recipe.SHADER_SHA,'app_entries':1,'runtime_verified':False,'physical_device_verified':False,'release_qualified':False,'linked':False,'ipa':False,'metal_compiled':False}
  (out/'BuildPlan.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
  print('ASHLEY_X44_ENGINEERING_PLAN_PASS inputs=283 resources=82 metalLibraryPlans=10 appEntries=1 graphSHA='+digest+' releaseQualified=false',flush=True)
  if not a.apple_build:return
  # Actual original shader code, real iPhoneOS compiler; no placeholder libs.
  libdir=work/'compiled';libdir.mkdir();libs={}
  for title,sources in shader_paths.items():
   airs=[]
   for i,source in enumerate(sources):
    p=libdir/f'{title}-{i}.air';assembly.run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',source,'-o',p);airs.append(p)
   output=libdir/(title+'.metallib');assembly.run('xcrun','--sdk','iphoneos','metallib',*airs,'-o',output)
   recipe.need(output.is_file() and output.read_bytes()[:4]==b'MTLB','actual compiled Metal library required');libs[title]=output
  recipe.need(set(libs)==set(shader_paths) and len(libs)==10,'wrong compiled library inventory')
  # The existing original resource/identity/one-target/optimized ARM64
  # builder is reused verbatim except explicit version and provenance fields.
  namespace={'__file__':str(builder),'__name__':'x44_same_bundle_builder'};exec(compile(text,str(builder),'exec'),namespace)
  build=work/'app-build';build.mkdir();artifact=out/'unsigned'
  namespace['build'](build,inputs,m['default_flags'],work/'GeneratedPreviewAssets',libs,artifact)
  assembly.run(sys.executable,'-B',HERE/'verify-ipa.py',x,head,artifact)
  plan.update(linked=True,ipa=True,metal_compiled=True,ipa_sha256=json.loads((artifact/'BUILD-MANIFEST.json').read_text())['ipa_sha256'])
  (out/'BuildPlan.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
if __name__=='__main__':main()
