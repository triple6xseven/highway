"""Use the pinned real Apple profile build path, with exact seek A/A/B."""
from pathlib import Path
import hashlib,sys
from probe import source
HERE=Path(__file__).resolve().parent
P=HERE.parent/'city-stage-latency/apple-profile.py'
b=P.read_bytes();assert hashlib.sha256(b).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
s=b.decode()
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"','GRAPH = "b52863058539a3aef2273bb4c09d6ac3f1561cafff559c80a02229baee3420bc"')
edit('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, height_root, result =')
edit('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==316 and overlay.digest(files)==GRAPH\n    read(height_root/"height.bin","0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a")\n    read(height_root/"height.json","2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42")')
edit('        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)',
     '        if not check_plan:\n            sdk=subprocess.check_output(["xcrun","--sdk","iphoneos","--show-sdk-path"],text=True).strip()\n            run("xcrun","--sdk","iphoneos","swiftc","-target","arm64-apple-ios16.0","-sdk",sdk,"-swift-version","5","-parse-as-library","-typecheck","-module-cache-path",d/"sdk-cache",*[x for f in flags for x in ("-D",f)],*sorted(graph.glob("*.swift")))\n            print("ASHLEY_CITY_SEEK_STAGE_IPHONEOS_PASS inputs=316 target=arm64-apple-ios16.0 noIPA=true physicalDevice=false",flush=True)\n        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)')
edit('CityPracticeFrameEvents.swift".split())','CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift".split())')
edit('+["HIGHWAY_CITY_STAGE_METAL_TEST"]','+["HIGHWAY_CITY_STAGE_METAL_TEST","HIGHWAY_CITY_SEEK_STAGE_TEST"]')
edit('probe.write_text(probe_source())','probe.write_text(NEW_PROBE())')
edit('        for i in (1,2):\n            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)\n            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)\n        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)', '''        result.mkdir()
        for mode in ("A1","A2","B"):
            dest=result/mode;dest.mkdir()
            print(f"ASHLEY_CITY_SEEK_STAGE_BEGIN mode={mode} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,height_root,mode,dest)
        run(sys.executable,COMPARE,result)''')
exec(compile(s,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','NEW_PROBE':source,'COMPARE':HERE/'compare.py'})
