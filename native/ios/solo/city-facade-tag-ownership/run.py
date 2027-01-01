"""Actual Apple offscreen exact Build50 ONE-frame facade tag diagnosis.
Usage: python3 -B run.py [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE OUT
No IPA/product enable, no overlap, no visual gate relaxation.
"""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util,json,platform,os,subprocess
os.environ['PYTHONDONTWRITEBYTECODE']='1';sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def load(n,p):
 spec=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 plan_only=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if plan_only else sys.argv[1:]
 assert len(args)==8
 assert plan_only or platform.system()=='Darwin','actual Apple Metal required'
 repo,owner,graph,registry,facades,damage,route,out=map(lambda p:Path(p).resolve(),args)
 assert not out.exists()
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 old=digest(files);assert old=='15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de' and len(files)==314,'exact ABBA Build50 only'
 n='CityAsterionSceneMetal.swift'
 assert sha(files[n])=='29f654446b3ad39a25fb38e4ceef7bddca1922029b6493376be4d2e8e7ecb073'
 original='    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n'
 replacement=original+'''    // Test-only immutable rough readback, not a second render owner.
    func overlapDiagnosticRough()throws->MTLTexture{try terrain.materialTextures().rough}
'''
 assert files[n].decode().count(original)==1
 files[n]=files[n].decode().replace(original,replacement,1).encode()
 ownerPatch=load('private_facade_tag_owner',HERE/'owner.py')
 files['CityBuildingsVisualMetal.swift']=ownerPatch.patch(files['CityBuildingsVisualMetal.swift'])
 # Actual optional hardware probe, never a fake primitive feature. The core
 # lit/tag/row diagnostic works without primitive_id. Build plan generates
 # both variant sources without claiming they execute.
 primitive=plan_only
 reason='source-only plan'
 if not plan_only:
  try:
   support=subprocess.run(['xcrun','--sdk','macosx','swift','-e','import Metal; print(MTLCreateSystemDefaultDevice()?.supportsShaderBarycentricCoordinates == true ? "yes":"no")'],capture_output=True,text=True,check=True)
   primitive=support.stdout.strip().endswith('yes')
   reason='actual device query'
  except (OSError,subprocess.CalledProcessError) as err:
   primitive=False;reason='query failed; row-only'
  if os.environ.get('HIGHWAY_TAG_FORCE_ROW_ONLY')=='1':primitive=False;reason='explicit row-only diagnostic'
 print(f'FACADE_TAG_PRIMITIVE_PLAN enabled={primitive} reason={reason}',flush=True)
 probe=load('gradient_probe',HERE/'probe.py')
 shader=load('gradient_shader',HERE/'shader.py')
 priorShader=repo/'native/ios/solo/city-facade-gradient/shader.py'
 expected={"BuildingsGradient","BuildingsTagOriginal","BuildingsTagGradient","BuildingsRowOriginal","BuildingsRowGradient"} | ({"BuildingsPrimitiveOriginal","BuildingsPrimitiveGradient"} if primitive else set())
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 raw=P.read_bytes();assert sha(raw)=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
 src=raw.decode()
 def edit(a,b):
  nonlocal src
  assert src.count(a)==1,a[:100]
  src=src.replace(a,b,1)
 edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{digest(files)}"')
 edit('assert len(files)==314 and overlay.digest(files)==GRAPH',f'assert len(files)=={len(files)} and overlay.digest(files)==GRAPH')
 edit('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, result =')
 edit('probe.write_text(probe_source())','probe.write_text(GRADIENT_PROBE())')
 edit('''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER''','''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        extraShaders=GRADIENT_VARIANTS(owner/"native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal",shader_paths["Buildings"][0],d)
        assert set(extraShaders)==TAG_EXPECTED
        print("FACADE_TAG_PLAN originalShaderCount=13 diagnosticShaderCount="+str(len(extraShaders)),flush=True)
        shader_paths.update(extraShaders)''')
 edit('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        result.mkdir()
        log=result/"tag-ownership.log"
        with log.open("w") as stream:
            subprocess.run(list(map(str,[d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,result/"frames"])),stdout=stream,check=True)
        run(sys.executable,GRADIENT_COMPARE,result/"frames",log)
'''.rstrip())
 with tempfile.TemporaryDirectory(prefix='hwy-facade-gradient-test-') as name:
  g=Path(name)
  for n,b in files.items():(g/n).write_bytes(b)
  sys.argv=[str(P),*(['--check-plan'] if plan_only else []),*map(str,[owner,g,registry,facades,damage,route,out])]
  print(f'FACADE_TAG_TEST_GRAPH pinned={old} testGraph={digest(files)} sources={len(files)} privateOwnerBindingAndReadOnlyTextureAccessorOnly=true',flush=True)
  exec(compile(src,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','GRADIENT_PROBE':lambda:probe.source(repo),'GRADIENT_VARIANTS':lambda original,merged,out:shader.variants(original,merged,out,priorShader,primitive),'TAG_EXPECTED':expected,'GRADIENT_COMPARE':HERE/'compare.py'})
if __name__=='__main__':main()
