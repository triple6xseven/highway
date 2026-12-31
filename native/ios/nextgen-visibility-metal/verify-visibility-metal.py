#!/usr/bin/env python3
"""Independent structural/statistical check on the actual Metal JSON receipt.
No claim of a physical iPhone test, and no fabricated fallback timings.
"""
import json,sys,math,re
from pathlib import Path
from collections import defaultdict,Counter
p=Path(sys.argv[1])
r=json.loads(p.read_bytes())
def need(v,what):
    if not v:raise RuntimeError(what)
def approx(a,b):
    return math.isclose(a,b,abs_tol=1e-8,rel_tol=1e-12)
def per(xs,frac):
    return sorted(xs)[math.ceil(len(xs)*frac)-1] if xs else None
def check_stats(actual,vals):
    need(actual["n"]==len(vals),"stat n")
    for k,v in (("p50",per(vals,.5)),("p95",per(vals,.95)),("max",max(vals) if vals else None)):
        got=actual.get(k)
        need(got is None if v is None else isinstance(got,(float,int)) and math.isfinite(got) and approx(got,v),"stat "+k)
need(r["width"]==986 and r["height"]==455,"landscape extent")
need(r["chunkTriangles"]==2048 and r["fullIndices"]==904188 and r["carBytes"]==1415328,"original geometry")
need(r["shadowCoverageUnchanged"] is True and r["stockCar"] is True and r["actualOffscreen"] is True,"real original scene")
need(all(r[k] is False for k in ("actualPresented","physicalIPhone","productEnabled")),"offscreen qualifier only")
need(bool(r["device"]) and bool(r["os"]),"qualified host")
rows=r["pairs"]
frames=r["frames"]
need(16<=frames<=128 and len(rows)==7*frames,"expected bounded coverage")
perframe=defaultdict(list)
routes=set();roads=set();serial=0
for i,q in enumerate(rows):
    need(q["frame"]==i//7 and q["firstVariant"]==("culled" if i%2 else "full"),"alternating pair sequence")
    a,b=q["full"],q["culled"]
    first,second=(a,b) if q["firstVariant"]=="full" else (b,a)
    need(first["serial"]==serial+1 and second["serial"]==serial+2,"real unique command receipts")
    serial+=2
    routes.add(q["route"])
    if q["section"].startswith("road."):roads.add(q["section"])
    need(q["comparedColorWords"]==q["comparedDepthWords"]==986*455 and q["occupied"]>986*455/20,"all pixels compared")
    for k in ("colorSHA256","depthSHA256"):
        need(re.fullmatch(r"[a-f0-9]{64}",q[k]) is not None,"readback digest")
    need(q["tick"]>=0 and q["revision"]>=q["tick"] and q["distance"]>=0 and q["speed"]>=0,"actual frame")
    need(a["worldIndices"]==r["fullIndices"] and a["mergedRanges"]==1,"full opaque world")
    need(0<b["worldIndices"]<=a["worldIndices"] and b["worldIndices"]%3==0 and 0<b["mergedRanges"]<=b["worldIndices"]//3,"culled world ranges")
    expected=2 if q["kind"] in ("cold","warmup-cold") else 0
    need(a["shadowPages"]==b["shadowPages"]==expected,"same shadow operations")
    for v in (a,b):
        need(math.isfinite(v["cpuEncodeMs"]) and v["cpuEncodeMs"]>=0,"CPU time")
        s,e,ms=v.get("gpuStartSeconds"),v.get("gpuEndSeconds"),v.get("gpuMs")
        actual=s is not None and e is not None and math.isfinite(s) and math.isfinite(e) and e>s>0
        need(ms is None if not actual else math.isfinite(ms) and approx(ms,1000*(e-s)),"actual Metal timestamps")
    perframe[q["frame"]].append(q)
need(routes=={"quay","ridge","market"} and len(roads)==8,"all real roads")
reduced=0
for chunk in perframe.values():
    need(Counter(q["kind"] for q in chunk)=={"warmup-cold":1,"warmup-cached":1,"cached":3,"cold":2},"per-pose warmed repeats")
    for field in ("route","section","tick","revision","colorSHA256","depthSHA256","distance","speed"):
        need(all(q[field]==chunk[0][field] for q in chunk),"same source and identical outputs across repeats: "+field)
    culled={q["culled"]["worldIndices"] for q in chunk}
    ranges={q["culled"]["mergedRanges"] for q in chunk}
    need(len(culled)==len(ranges)==1,"deterministic plan")
    reduced+=next(iter(culled))<r["fullIndices"]
need(reduced>0,"not a full-vs-full no-op")
words=len(rows)*986*455
need(r["comparedColorWords"]==r["comparedDepthWords"]==words,"total compared words")
def stratum(kind,key):
    subset=[q for q in rows if q["kind"]==kind]
    s=r[key]
    need(s["pairs"]==len(subset),"measured pair count")
    ca=[q["full"]["cpuEncodeMs"] for q in subset];cb=[q["culled"]["cpuEncodeMs"] for q in subset]
    g=[(q["full"]["gpuMs"],q["culled"]["gpuMs"]) for q in subset if q["full"].get("gpuMs") is not None and q["culled"].get("gpuMs") is not None]
    ga=[a for a,_ in g];gb=[b for _,b in g]
    need(s["gpuTimestampPairs"]==len(g),"GPU timestamp availability")
    for n,v in (("cpuFull",ca),("cpuCulled",cb),("cpuPairedDeltaMs",[b-a for a,b in zip(ca,cb)]),
                ("gpuFull",ga),("gpuCulled",gb),("gpuPairedDeltaMs",[b-a for a,b in g])):
        check_stats(s[n],v)
    return len(g),len(subset)
warm=stratum("cached","warm")
cold=stratum("cold","cold")
print(f"TIDAL_VISIBILITY_METAL_RECEIPT_PASS frames={frames} pairs={len(rows)} colorWords={words} depthWords={words} repeatedHashesExact=true reducedFrames={reduced} warmGPUPairs={warm[0]}/{warm[1]} coldGPUPairs={cold[0]}/{cold[1]} physicalDevice=false")
