"""Actual expanded City same-packet ABBA/BAAB; no IPA, no activation.
Usage:
 python3 -B verify-depth.py [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE
Do not pass a modified or unauthenticated graph. Input never mutated.
"""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util
HERE=Path(__file__).resolve().parent
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
 plan_only=sys.argv[1:2]==['--check-plan']
 args=sys.argv[2:] if plan_only else sys.argv[1:]
 assert len(args)==7
 repo,owner,graph,registry,facades,damage,route=map(lambda p:Path(p).resolve(),args)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 raw=P.read_bytes();assert hashlib.sha256(raw).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
 script=raw.decode()
 overlay=load('depth_candidate_overlay',HERE/'depth-overlay.py')
 probe=load('depth_candidate_probe',HERE/'depth-probe.py')
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 out=overlay.transform(files)
 def edit(a,b):
  nonlocal script
  assert script.count(a)==1,a
  script=script.replace(a,b,1)
 edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{overlay.digest(out)}"')
 edit('assert len(files)==314 and overlay.digest(files)==GRAPH',f'assert len(files)=={len(out)} and overlay.digest(files)==GRAPH')
 edit('probe.write_text(probe_source())','probe.write_text(DEPTH_PROBE())')
 # Build51's seekable archive requires these two staged source types.
 edit('CityPracticeFrameEvents.swift".split())','CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift".split())')
 edit('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)''')
 # Use actual SDK typecheck for the PRODUCT variant, separate from the
 # test-only offscreen extension and main executable.
 edit('        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)',
 '''        if not check_plan:
            sdk=subprocess.check_output(["xcrun","--sdk","iphoneos","--show-sdk-path"],text=True).strip()
            iphone_flags=flags + (["HIGHWAY_TIDAL_LIVE_CANDIDATE"] if len(files)==341 else [])
            run("xcrun","--sdk","iphoneos","swiftc","-target","arm64-apple-ios16.0","-sdk",sdk,"-swift-version","5","-parse-as-library","-typecheck","-module-cache-path",d/"ios-cache",*[x for f in iphone_flags for x in ("-D",f)],*sorted(graph.glob("*.swift")))
            print("ASHLEY_CITY_DEPTH_IOS16_SDK_PASS physicalDevice=false noIPA=true",flush=True)
        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)''')
 with tempfile.TemporaryDirectory(prefix='hwy-depth-graph-') as name:
  g=Path(name)
  for n,b in out.items():(g/n).write_bytes(b)
  sys.argv=[str(P),*(['--check-plan'] if plan_only else []),*map(str,[owner,g,registry,facades,damage,route])]
  print(f"ASHLEY_DEPTH_STORE_GRAPH_CANDIDATE baseline={overlay.digest(files)} candidate={overlay.digest(out)} sources={len(out)} shippingFilesChanged=2 noIPA=true",flush=True)
  exec(compile(script,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','DEPTH_PROBE':lambda:probe.source(repo)})
if __name__=='__main__':main()
