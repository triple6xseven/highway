import Foundation
private struct Oracle: Decodable {
    let relics: [NativeRelic]
    struct Case: Decodable { let pose: NativeRelicPose; let found: [Int] }
    struct Draw: Decodable { let x,z,time: Double; let reduced: Bool; let found:[Int]; let matrices:[Float] }
    let cases: [Case]
    let draw: [Draw]
}
@main struct RelicChecks {
    @MainActor static func main() throws {
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        precondition(o.relics==NativeRelic.original && o.relics.count==70)
        for t in o.cases {
            var h=NativeRelicHunt()
            precondition(h.tick(t.pose,scope:.localCity)==t.found)
            precondition(h.left==70-t.found.count)
            precondition(h.tick(t.pose,scope:.localCity).isEmpty)
            for s in [NativeRelicScope.practice,.replay,.online,.garage] {
                var h=NativeRelicHunt()
                precondition(h.tick(t.pose,scope:s).isEmpty && !h.dirty)
            }
        }
        var values=0, maxError:Float=0
        for t in o.draw {
            var h=NativeRelicHunt()
            let bits=(0..<70).map{ t.found.contains($0) ? "1" : "0" }.joined()
            h.load(original:nil,ledger:bits)
            var matrices=[Float]()
            NativeRelicDrawPlan.visit(x:t.x,z:t.z,time:t.time,reduced:t.reduced,hunt:h,scope:.localCity,visible:{_,_,_,_ in true},emit:{ m in
                for c in [m.c0,m.c1,m.c2,m.c3] { for i in 0..<4 { matrices.append(c[i]) } }
            })
            precondition(matrices.count==t.matrices.count)
            for (a,b) in zip(matrices,t.matrices) { maxError=max(maxError,abs(a-b));precondition(abs(a-b)<0.000002);values+=1 }
        }
        // Old 50-bit ledger and future tail, two stale writers, no fresh writes.
        var h=NativeRelicHunt()
        let old="1"+String(repeating:"0",count:49)
        let future=String(repeating:"0",count:69)+"10101"
        h.load(original:old,ledger:future)
        precondition(h.found==[0,69] && h.pending(original:old,ledger:future)==nil)
        let r=o.relics[51]
        let pose=NativeRelicPose(x:r.x,z:r.z,altitude:r.y,airborne:true)
        precondition(h.tick(pose,scope:.localCity)==[51])
        let concurrent=String(repeating:"0",count:20)+"1"+String(repeating:"0",count:48)+"10101"
        let snapshot=h.pending(original:old,ledger:concurrent)!
        precondition(snapshot.original.count==50 && snapshot.ledger.count==74 && snapshot.ledger.hasSuffix("0101") && h.found==[0,20,51,69])
        h.didSave();precondition(h.pending(original:old,ledger:concurrent)==nil)
        for bad in ["☃",String(repeating:"1",count:4097)," 1","1x","1\n"] {
            var tmp=NativeRelicHunt();tmp.load(original:bad,ledger:bad);precondition(tmp.found.isEmpty)
        }
        for bad in [Double.nan,.infinity,-.infinity,1e15] {
            var tmp=NativeRelicHunt()
            precondition(tmp.tick(.init(x:bad,z:0,altitude:0,airborne:false),scope:.localCity).isEmpty)
        }
        let suite="highway.relic.test."+UUID().uuidString
        let defaults=UserDefaults(suiteName:suite)!
        defer{defaults.removePersistentDomain(forName:suite)}
        let a=NativeRelicLedger(defaults:defaults)
        let b=NativeRelicLedger(defaults:defaults)
        precondition(defaults.persistentDomain(forName:suite)?.isEmpty ?? true)
        precondition(a.tick(pose,scope:.practice).isEmpty)
        precondition(a.tick(pose,scope:.localCity)==[51])
        let q=o.relics[52]
        precondition(b.tick(.init(x:q.x,z:q.z,altitude:q.y,airborne:true),scope:.localCity)==[52])
        let c=NativeRelicLedger(defaults:defaults)
        precondition(c.hunt.found==[51,52])
        let badge=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        precondition(badge.count==NativeRelicDrawPlan.vertexBytes && NativeRelicDrawPlan.maxInstances==70)
        print("NATIVE_RELIC_PASS placements=70 pickupCases=\(o.cases.count) isolatedScopeRefusals=\(o.cases.count*4) drawCases=\(o.draw.count) matrixValues=\(values) maxError=\(maxError) originalBadgeBytes=\(badge.count) persistence=legacy+future+stale+reopen physicalDevice=false")
    }
}
