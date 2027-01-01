"""Generate isolated Saffron route sampler from the exact selected Canyon math.
Only authored route identity/data changes; no Stage launch or replacement of installed Canyon.
"""
from pathlib import Path
import hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
repo,graph,source,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists()
f={q.name:q.read_bytes() for q in graph.iterdir()}
assert len(f)==345 and sha((json.dumps({k:sha(v) for k,v in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
p=source/'source-receipt.json';raw=p.read_bytes();assert sha(raw)=='d55831a2ebfdb72fc8d3c25eb0a11bdf62d09e99ea56be4133ca2ea5ebd8ae3c';r=json.loads(raw)
assert sha((source/'oracle.json').read_bytes())=='41f70d5293c57d53faf38b7e66d4f82e128e1c0d20f1438e69702863b8d68efe'
assert r['sourceRevision']=='2bb35b1ea71b80acae63d5effbf8e616adc08274' and r['sourceTree']=='bdbde5d7dbbece7035d350a02891de8e59e17daf'
assert r['tableSHA256']=='ccf5352aa282e75103ba65fc42a1a888afb44a5e8a2daedae092508c624db435'
assert r['tableRows']==4801 and r['gradeMatches']==10459 and r['probes']==10459 and r['renderRows']==1201
p=source/'SaffronRouteData.generated.swift';generated=p.read_bytes()
assert sha(generated)==r['generatedSHA256']=='ae0816ecb39fc793e89591aa0b0e5273ac12f3ca1ffcc2c28a57fa00a2195927'
s=f['CanyonPassRoute.swift'].decode()
# All field/math operations retained verbatim; only separate nominal identity
# and exact original route1 authored table differ in the isolated sampler.
s=s.replace('CanyonRouteError','SaffronRouteError').replace('CanyonRoadPoint','SaffronRoadPoint').replace('CanyonRoadContext','SaffronRoadContext').replace('CanyonRoadSurface','SaffronRoadSurface').replace('CanyonRoadCorridor','SaffronRoadCorridor').replace('CanyonPassRoute','SaffronPassRoute').replace('CanyonRouteData','SaffronRouteData')
def edit(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
edit('route index 0 / layout 1','route index 1 / layout 1')
edit('    let index = 0','    let index = 1')
edit('    let id = "canyon"','    let id = "ridge1"')
edit('    let name = "Midnight Touge"','    let name = "Saffron Ridge"')
edit('index: Int = 0, layout','index: Int = 1, layout')
edit('index == 0, layout == 1','index == 1, layout == 1')
edit('pinned canyon, not guessed','pinned Saffron Ridge, not guessed')
out.mkdir();(out/'SaffronPassRoute.swift').write_text(s);(out/'SaffronRouteData.generated.swift').write_bytes(generated)
checks=repo/'native/ios/core/physics/route/tests/RouteChecks.swift';raw=checks.read_bytes();assert sha(raw)=='f18ef7a9b0f44def97c9d4c9155957af05b8f9d4ed652df6acc6dbffb4bf7cfa'
c=raw.decode()
for old,new in [('CanyonRouteError','SaffronRouteError'),('CanyonRoadPoint','SaffronRoadPoint'),('CanyonRoadContext','SaffronRoadContext'),('CanyonRoadSurface','SaffronRoadSurface'),('CanyonRoadCorridor','SaffronRoadCorridor'),('CanyonPassRoute','SaffronPassRoute'),('CanyonRouteData','SaffronRouteData')]:
 c=c.replace(old,new)
def cedit(a,b):
 global c
 assert c.count(a)==1,(a,c.count(a));c=c.replace(a,b)
cedit('        let probes: [Probe]','        let probes: [Probe]\n        let renderRows:[RenderRow]\n        let sourceTree:String')
cedit('    struct TableRow:', '    struct RenderRow:Decodable{let s:Double;let center,left,right:[Float];let heading,bank:Double}\n    struct TableRow:')
cedit('route.id == "canyon" && route.name == "Midnight Touge" && route.index == 0','route.id == "ridge1" && route.name == "Saffron Ridge" && route.index == 1')
cedit('for i in [-1, 1, 14, Int.max]','for i in [-1, 0, 2, 14, Int.max]')
cedit('        let start = try route.point',r"""        try require(v.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && v.renderRows.count==1201,"original render road sample count")
        for (i,r) in v.renderRows.enumerated(){
            try require(r.s==Double(i)*2 && r.bank==0,"exact station order")
            for (x,expected) in [(0.0,r.center),(-6.4,r.left),(6.4,r.right)]{
                let p=try route.point(at:r.s,lateral:x)
                try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 road row \(i)")
            }
        }
        let other=try CanyonPassRoute(mode:mode()),sa=try route.point(at:1010,lateral:0),ca=try other.point(at:1010,lateral:0)
        try require(sa.x != ca.x && sa.z != ca.z,"different original route not Canyon alias")
        print("SAFFRON_RENDER_SOURCE_ROWS_PASS originalRoadRows=1201 Float32Words=10809 actualGPU=false")
        let start = try route.point""")
(out/'RouteChecks.swift').write_text(c)
print('SAFFRON_NATIVE_ROUTE_SOURCE_PASS originalTableSHA='+r['tableSHA256']+' isolatedRouteSHA='+sha(s.encode())+' noProduct=true')
