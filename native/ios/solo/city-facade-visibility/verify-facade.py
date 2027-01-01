"""Actual Build54 Apple full route, paired full vs conservative facade ranges.
Usage: python verify-facade.py [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE HEIGHT_ROOT
No source or product mutation. Only real Mac Metal for the paired render.
"""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util
HERE=Path(__file__).resolve().parent
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 plan_only=sys.argv[1:2]==['--check-plan']
 args=sys.argv[2:] if plan_only else sys.argv[1:]
 assert len(args)==8
 repo,owner,graph,registry,facades,damage,route,height=map(lambda p:Path(p).resolve(),args)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 raw=P.read_bytes();assert hashlib.sha256(raw).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
 # This exact unchanged source shader is part of the proof of the
 # OUTER-only radial omission. Never silently use a new discard condition.
 shader=owner/'native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal'
 assert hashlib.sha256(shader.read_bytes()).hexdigest()=='267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d'
 script=raw.decode()
 overlay=load('facade_candidate_overlay',HERE/'facade-overlay.py')
 probe=load('facade_candidate_probe',HERE/'facade-probe.py')
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 out=overlay.transform(files)
 def edit(a,b):
  nonlocal script
  assert script.count(a)==1,a
  script=script.replace(a,b,1)
 edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{overlay.digest(out)}"')
 edit('assert len(files)==314 and overlay.digest(files)==GRAPH',f'assert len(files)=={len(out)} and overlay.digest(files)==GRAPH')
 edit('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFacadeVisibilityPlan.swift","CityRouteStopEvidence.swift","CityFullHeightStore.swift","CityFullGroundSampler.swift"}')
 edit('+"HIGHWAY_CITY_STAGE_METAL_TEST"' if '+"HIGHWAY_CITY_STAGE_METAL_TEST"' in script else '+["HIGHWAY_CITY_STAGE_METAL_TEST"]','+["HIGHWAY_CITY_STAGE_METAL_TEST","HIGHWAY_CITY_FACADE_VISIBILITY_TEST"]')
 edit('probe.write_text(probe_source())','probe.write_text(FACADE_PROBE())')
 edit('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)''')
 # Exact packaged Build54 height sibling; never use inline fallback.
 height_data={n:(height/n).read_bytes() for n in ('height.bin','height.json')}
 assert len(height_data['height.bin'])==2178592 and hashlib.sha256(height_data['height.bin']).hexdigest()=='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'
 assert len(height_data['height.json'])==28271 and hashlib.sha256(height_data['height.json']).hexdigest()=='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
 edit('        physical.mkdir()',"""        physical.mkdir()
        hp=d/"CityFullHeightStoreV1";hp.mkdir()
        for n,b in HEIGHT_DATA.items():(hp/n).write_bytes(b)""")
 with tempfile.TemporaryDirectory(prefix='hwy-facade-visibility-graph-') as name:
  g=Path(name)
  for n,b in out.items():(g/n).write_bytes(b)
  sys.argv=[str(P),*(['--check-plan'] if plan_only else []),*map(str,[owner,g,registry,facades,damage,route])]
  print(f"ASHLEY_CITY_FACADE_VISIBILITY_GRAPH baseline={overlay.digest(files)} candidate={overlay.digest(out)} inputs={len(out)} offscreenOnly=true",flush=True)
  exec(compile(script,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','FACADE_PROBE':lambda:probe.source(repo),'HEIGHT_DATA':height_data})
if __name__=='__main__':main()
