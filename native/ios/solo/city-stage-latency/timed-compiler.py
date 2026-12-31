"""Instrument only the existing authenticated host route, never shipping sources."""
from pathlib import Path
import os, subprocess, sys

args = sys.argv[1:]
harnesses = [Path(p) for p in args if Path(p).name == "HostChecks.swift"]
assert len(harnesses) == 1
p = harnesses[0]
s = p.read_text()

def edit(old, new):
    global s
    assert s.count(old) == 1, old[:100]
    s = s.replace(old, new, 1)

edit('        var swaps=0,sceneDraws=0,observeOnly=0,peakResidents=lastWindow.count',
'''        var swaps=0,sceneDraws=0,observeOnly=0,peakResidents=lastWindow.count
        struct RouteLatency {
            let tick:Int,owner:Int,priorOwner:Int,ids:[Int],priorIDs:[Int],advanceNS:UInt64
            let sceneNS:UInt64,drew:Bool
        }
        var latencies=[RouteLatency]()
        latencies.reserveCapacity(route.rows.count)''')
edit('        try require(try need(continuous.advance(at:1002,run:cr),"continuous baseline").committed==0,"zero elapsed baseline")',
'''        let baselineStart=DispatchTime.now().uptimeNanoseconds
        let baselineResult=continuous.advance(at:1002,run:cr)
        let baselineNS=DispatchTime.now().uptimeNanoseconds-baselineStart
        try require(try need(baselineResult,"continuous baseline").committed==0,"zero elapsed baseline")''')
edit(r'            let step=try need(continuous.advance(at:1002+Double(tick)*dt,run:cr),"continuous callback \(tick)")',
r'''            let advanceStart=DispatchTime.now().uptimeNanoseconds
            let stepResult=continuous.advance(at:1002+Double(tick)*dt,run:cr)
            let advanceNS=DispatchTime.now().uptimeNanoseconds-advanceStart
            let step=try need(stepResult,"continuous callback \(tick)")''')
edit('            let changedOwner=owners.last != owner,changedWindow=lastWindow != r.physicsTileIDs',
'''            let priorOwner=owners.last!,priorIDs=lastWindow
            let changedOwner=priorOwner != owner,changedWindow=priorIDs != r.physicsTileIDs''')
edit('            if changedOwner || changedWindow || tick%60==0 || tick==route.rows.count {',
'''            let didDraw=changedOwner || changedWindow || tick%60==0 || tick==route.rows.count
            let sceneStart=DispatchTime.now().uptimeNanoseconds
            if didDraw {''')
edit('                observeOnly+=1\n            }\n        }\n        try require(owners==[189,188,170,169,168,167,149,148]',
'''                observeOnly+=1
            }
            let sceneNS=DispatchTime.now().uptimeNanoseconds-sceneStart
            latencies.append(.init(tick:tick,owner:owner,priorOwner:priorOwner,ids:r.physicsTileIDs,priorIDs:priorIDs,advanceNS:advanceNS,sceneNS:sceneNS,drew:didDraw))
        }
        try require(latencies.count==11262 && latencies.enumerated().allSatisfy{$0.offset+1==$0.element.tick && $0.element.advanceNS>0 && $0.element.sceneNS>0},"complete timed route")
        let steady=latencies.filter{$0.owner==$0.priorOwner && $0.ids==$0.priorIDs}
        let ownerOnly=latencies.filter{$0.owner != $0.priorOwner && $0.ids==$0.priorIDs}
        let windowChanges=latencies.filter{$0.ids != $0.priorIDs}
        try require(steady.count+ownerOnly.count+windowChanges.count==latencies.count && windowChanges.count==swaps,"disjoint transition partition")
        func printLatency(_ group:String,_ values:[UInt64]){
            let sorted=values.sorted()
            guard let max=sorted.last else{print("ASHLEY_STAGE_LATENCY group=\\(group) count=0");return}
            func percentile(_ fraction:Double)->Double{
                Double(sorted[min(sorted.count-1,Int(ceil(Double(sorted.count)*fraction))-1)])/1e6
            }
            print("ASHLEY_STAGE_LATENCY group=\\(group) count=\\(sorted.count) p50Ms=\\(percentile(0.5)) p95Ms=\\(percentile(0.95)) p99Ms=\\(percentile(0.99)) maxMs=\\(Double(max)/1e6) over8_33=\\(sorted.filter{$0>8_333_333}.count) over16_67=\\(sorted.filter{$0>16_666_667}.count)")
        }
        print("ASHLEY_STAGE_LATENCY_BASE baselineNs=\\(baselineNS) ticks=11262 warmupExcluded=true")
        printLatency("steady.advance",steady.map(\\.advanceNS))
        printLatency("ownerOnly.advance",ownerOnly.map(\\.advanceNS))
        printLatency("windowChange.advance",windowChanges.map(\\.advanceNS))
        printLatency("observed.scene",latencies.filter{!$0.drew}.map(\\.sceneNS))
        printLatency("drawn.scene",latencies.filter{$0.drew}.map(\\.sceneNS))
        for r in latencies where r.owner != r.priorOwner || r.ids != r.priorIDs {
            print("ASHLEY_STAGE_LATENCY_SEAM tick=\\(r.tick) owner=\\(r.priorOwner)->\\(r.owner) tiles=\\(r.priorIDs)->\\(r.ids) advanceMs=\\(Double(r.advanceNS)/1e6) sceneMs=\\(Double(r.sceneNS)/1e6)")
        }
        print("ASHLEY_STAGE_LATENCY_PASS ticks=11262 windows=\\(windowChanges.count) ownerOnly=\\(ownerOnly.count) steady=\\(steady.count) hostOnly=true gpu=false device=false")
        try require(owners==[189,188,170,169,168,167,149,148]''')
p.write_text(s)
# The upstream correctness harness runs Onone. Profile an optimized binary,
# with the same code, inputs and strict/behavioral gates. No shipping change.
assert args.count("-Onone") == 1
args[args.index("-Onone")] = "-O"
subprocess.run([os.environ["HIGHWAY_LATENCY_SWIFTC"], *args], check=True)
