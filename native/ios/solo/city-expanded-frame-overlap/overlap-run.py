"""Reuse exact original-resource Apple profile builder for actual pair GPU work."""
from pathlib import Path
import hashlib,sys,importlib.util
HERE=Path(__file__).resolve().parent
P=HERE.parent/'city-stage-latency/apple-profile.py'
b=P.read_bytes();assert hashlib.sha256(b).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
s=b.decode()
spec=importlib.util.spec_from_file_location('pair_probe',HERE/'overlap-probe.py')
probe=importlib.util.module_from_spec(spec);spec.loader.exec_module(probe)
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"','GRAPH = "15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de"')
edit('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, result =')
edit('probe.write_text(probe_source())','probe.write_text(OVERLAP_PROBE())')
edit('        for i in (1,2):\n            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)\n            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)\n        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)','''        result.mkdir()
        for mode in ("A1","A2","B","C"):
            print(f"ASHLEY_CITY_PAIR_BEGIN mode={mode} graphSHA={GRAPH}",flush=True)
            with (result/(mode+".log")).open("w") as log:
                subprocess.run(list(map(str,[d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,mode,result/mode])),stdout=log,check=True)
            print((result/(mode+".log")).read_text().splitlines()[-1],flush=True)
        run(sys.executable,DIAGNOSE,result)
        run(sys.executable,COMPARE,result)''')
exec(compile(s,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','OVERLAP_PROBE':probe.source,'COMPARE':HERE/'overlap-compare.py','DIAGNOSE':HERE/'diagnose.py'})
