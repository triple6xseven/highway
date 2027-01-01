"""Actual Apple offscreen diagnostic ABBA. No product activation or IPA.
Usage: python3 -B verify-abba.py [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE OUT
"""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util,json
HERE=Path(__file__).resolve().parent
PINS={
'15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de':314,
'379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408':316,
'864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133':341,
}
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def load(n,p):
 spec=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 plan_only=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if plan_only else sys.argv[1:]
 assert len(args)==8
 repo,owner,graph,registry,facades,damage,route,out=map(lambda p:Path(p).resolve(),args)
 assert not out.exists()
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 old=digest(files);assert PINS.get(old)==len(files),'known authentic actual products only'
 n='CityAsterionSceneMetal.swift'
 assert hashlib.sha256(files[n]).hexdigest()=='29f654446b3ad39a25fb38e4ceef7bddca1922029b6493376be4d2e8e7ecb073'
 original='    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n'
 replacement=original+'''    // Test-only readback. The actual texture and mip chain are immutable.
    func overlapDiagnosticRough()throws->MTLTexture{try terrain.materialTextures().rough}
'''
 assert files[n].decode().count(original)==1
 files[n]=files[n].decode().replace(original,replacement,1).encode()
 probe=load('abba_probe',HERE/'probe-source.py')
 shader=load('abba_shader',HERE/'shader-diagnostic.py')
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 raw=P.read_bytes();assert hashlib.sha256(raw).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
 src=raw.decode()
 def edit(a,b):
  nonlocal src
  assert src.count(a)==1,a[:100]
  src=src.replace(a,b,1)
 edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{digest(files)}"')
 edit('assert len(files)==314 and overlay.digest(files)==GRAPH',f'assert len(files)=={len(files)} and overlay.digest(files)==GRAPH')
 edit('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, result =')
 edit('probe.write_text(probe_source())','probe.write_text(ABBA_PROBE())')
 edit('''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER''','''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        extraShaders=ABBA_VARIANTS(owner/"native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal",shader_paths["Buildings"][0],d)
        assert set(extraShaders)=={"BuildingsTag","BuildingsRough","BuildingsLight","BuildingsRibs"}
        print("ASHLEY_CITY_ABBA_PLAN originalShaderCount=13 diagnosticShaderCount=4",flush=True)
        shader_paths.update(extraShaders)''')
 edit('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        result.mkdir()
        log=result/"abba.log"
        with log.open("w") as stream:
            subprocess.run(list(map(str,[d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,result/"frames"])),stdout=stream,check=True)
        run(sys.executable,ABBA_COMPARE,result/"frames",log)
'''.rstrip())
 with tempfile.TemporaryDirectory(prefix='hwy-abba-test-graph-') as name:
  g=Path(name)
  for n,b in files.items():(g/n).write_bytes(b)
  sys.argv=[str(P),*(['--check-plan'] if plan_only else []),*map(str,[owner,g,registry,facades,damage,route,out])]
  print(f'ASHLEY_CITY_ABBA_GRAPH pinned={old} testGraph={digest(files)} sourceCount={len(files)} renderUnchanged=true',flush=True)
  exec(compile(src,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','ABBA_PROBE':lambda:probe.source(repo),'ABBA_VARIANTS':shader.variants,'ABBA_COMPARE':HERE/'compare-abba.py'})
if __name__=='__main__':main()
