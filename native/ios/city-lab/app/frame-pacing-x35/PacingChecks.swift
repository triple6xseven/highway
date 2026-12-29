import Foundation
private enum Fault:Error{case mismatch(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Fault.mismatch(what)}}
@main struct PacingChecks {
    static func report(_ p:CityX35FramePacing.Summary)throws->[String:Any]{
        try need(p.valid,"invalid summary invariant")
        return try JSONSerialization.jsonObject(with:JSONEncoder().encode(p)) as! [String:Any]
    }
    static func dict(_ p:[String:Any],_ k:String)->[String:Any]{p[k] as! [String:Any]}
    static func main()throws{
        var t=0.0,p=CityX35FramePacing()
        // Binary representable times: 15.625ms at 64Hz, 1.953125ms
        // actual callback dwell. Every 100th frame has a 125ms entry
        // interval and >half idle gap. No FPS is fabricated from entries.
        for i in 0..<10_000 {
            p.enter(at:t,pending:i%7==0 ? .presentation:i%11==0 ? .upload:.none)
            p.exit(at:t+1.0/512)
            p.acceptedPresentation(at:t+1.0)
            p.acceptedCPU(3.125)
            if i%20==0{p.acceptedGPU(nil)}else{p.acceptedGPU(2.5)}
            t += (i%100==99 ? 0.125:1.0/64)
        }
        let r=try report(p.value),entry=dict(r,"callbackEntry"),idle=dict(r,"callbackIdle"),dwell=dict(r,"callbackWork"),present=dict(r,"presented"),cpu=dict(r,"cpuWorld"),gpu=dict(r,"gpuCommand")
        try need(r["callbacks"] as? Int==10_000,"actual callbacks")
        try need(entry["samples"] as? Int==9999 && entry["atLeast50ms"] as? Int==99,"exact entry cadence")
        try need(entry["p50UpperMs"] as? Double==16 && entry["p95UpperMs"] as? Double==16 && entry["p99UpperMs"] as? Double==16 && entry["maxMs"] as? Double==125,"bounded quantile")
        try need(idle["atLeast50ms"] as? Int==99 && r["idleDominantSlowEntries"] as? Int==99,"long idle correlation")
        try need(dwell["samples"] as? Int==10_000 && dwell["p95UpperMs"] as? Double==2 && dwell["atLeast50ms"] as? Int==0,"actual callback dwell")
        try need(present["samples"] as? Int==9999 && present["maxMs"] as? Double==125,"matched presentation interval")
        try need(cpu["samples"] as? Int==10_000 && cpu["p95UpperMs"] as? Double==4 && gpu["samples"] as? Int==9500 && (r["gpuUnavailable"] as? Int)==500,"independent CPU/GPU/unavailable")
        try need(r["callbacksWithPendingPresentation"] as? Int==1429 && r["callbacksWithPendingUpload"] as? Int==780,"actual pending labels")
        // A 55ms callback and 60ms entry interval should not be classified
        // as a long idle gap. Cut mid callback and don't bridge 700 seconds.
        var q=CityX35FramePacing()
        q.enter(at:1,pending:.none);q.exit(at:1.055)
        q.enter(at:1.060,pending:.presentation);q.cut();q.exit(at:1.061)
        q.enter(at:701,pending:.none);q.exit(at:701.01)
        q.acceptedPresentation(at:701);q.cut();q.acceptedPresentation(at:900)
        q.enter(at:.nan,pending:.none)
        q.enter(at:901,pending:.none);q.exit(at:900)
        q.acceptedGPU(.infinity)
        let s=try report(q.value)
        try need(s["slowEntries"] as? Int==1 && s["idleDominantSlowEntries"] as? Int==0,"busy callback != idle")
        try need(dict(s,"callbackEntry")["samples"] as? Int==1 && dict(s,"presented")["samples"] as? Int==0,"no crossing cuts")
        try need(s["invalidPair"] as? Int==2 && dict(s,"gpuCommand")["invalid"] as? Int==1,"invalid rejected")
        // bounded 60k fixed arrays, over 10s overflow does not claim p99
        var big=CityX35FramePacing()
        for i in 0..<432_010{big.acceptedCPU(i%2==0 ? 20_000:.infinity)}
        let b=try report(big.value),c=dict(b,"cpuWorld")
        try need(c["samples"] as? Int==216_000 && c["invalid"] as? Int==216_000 && c["overflowOver10s"] as? Int==216_000 && c["p99UpperMs"]==nil && c["maxMs"] as? Double==20_000,"bounded overflow explicit")
        // Actual old diagnostic receipt guard protects cumulative GPU/CPU.
        var d=CityX33PreviewDiagnostics();d.phase(.running)
        d.start(sourceRevision:String(repeating:"a",count:40))
        let key=CityDevFrameKey(command:UUID(),stage:UUID(),owner:UUID(),epoch:UUID(),tick:1,view:UUID(),material:UUID(),presentationRequested:true)
        let foreign=CityDevFrameKey(command:key.command,stage:key.stage,owner:UUID(),epoch:key.epoch,tick:key.tick,view:key.view,material:key.material,presentationRequested:true)
        d.pacingEnter(at:1,pending:.none);d.submitted(key);d.recordWorldCPU(foreign,milliseconds:111);d.recordWorldCPU(key,milliseconds:3.125);d.recordWorldCPU(key,milliseconds:222)
        d.terminal(foreign,success:true,gpuMilliseconds:333);d.terminal(key,success:true,gpuMilliseconds:2.5);d.terminal(key,success:true,gpuMilliseconds:444)
        d.presented(foreign,at:1.25);d.presented(key,at:1.5);d.pacingExit(at:1.01)
        d.phase(.pausedFocus);d.stop()
        let bytes=try d.export(),json=try JSONSerialization.jsonObject(with:bytes) as! [String:Any],pace=dict(json,"pacing")
        try need(dict(pace,"cpuWorld")["samples"] as? Int==1 && dict(pace,"gpuCommand")["samples"] as? Int==1,"matched receipts only")
        try need(dict(pace,"cpuWorld")["maxMs"] as? Double==3.1 && dict(pace,"gpuCommand")["maxMs"] as? Double==2.5,"actual samples, not forged ones")
        d.pacingEnter(at:12,pending:.presentation);d.pacingExit(at:13)
        let after=try d.export();try need(after==bytes,"stopped immutable")
        let str=String(decoding:bytes,as:UTF8.self)
        try need(!str.contains(key.command.uuidString) && !str.contains("previousEntry") && !str.contains("previousExit") && bytes.count<32*1024,"privacy bounded export")
        print("X35_PACING_HOST_PASS 10,000 actual-shaped inputs, 99 long idle / 1 busy long callback, 432,000 sample cap, no crossing cut, exact receipt negatives; explicit unavailable GPU; opt-in frozen report \(bytes.count)B; no actual iPhone timings")
    }
}
