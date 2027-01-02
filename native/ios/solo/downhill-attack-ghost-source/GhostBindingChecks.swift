import Foundation
@MainActor enum GhostBindingChecks {
    struct Fault:Error{let detail:String}
    static func require(_ yes:@autoclosure ()->Bool,_ what:String)throws {if !yes(){throw Fault(detail:what)}}
    static func run(root:URL)throws {
        let scope=try NativeSoloTougeScope(index:4,direction:.downhill)
        let tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route4-attack-clean-pulse65.attack.json")),scope:scope)
        var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
        while try !replay.advance(maximum:128){}
        guard let trace=replay.ghost else{throw Fault(detail:"missing qualified trace")}
        let b=try ZxcSportTouchBinding(practiceRoute:.violet,objective:.attack),control=try ZxcSportTouchBinding(practiceRoute:.violet,objective:.attack)
        let title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
        let pad=NativeInputPoint(x:120,y:120)
        var handles:[NativeArrowSurfaceHandlers<GroundedFrameLease>]=[]
        for item in [b,control]{
            guard let h=item.attachForHostTest()else{throw Fault(detail:"attach")}
            handles.append(h);item.foregrounded();item.focusGained()
            try require(item.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"host certificate")
        }
        try require(!b.installAttackGhost(trace,tape:tape),"no renderer authority")
        b.setGhostRenderingAvailable(true) // host-only stand-in; GPU witness must use actual pipeline.
        try require(b.installAttackGhost(trace,tape:tape) && !b.installAttackGhost(trace,tape:tape),"install once")
        try require(b.ghostSample(for:b.snapshot)==trace.sample(committedTick:0,scope:scope),"initial raw tick")
        try require(b.resume() && control.resume(),"resume both")
        let leases=[b.frameLease!,control.frameLease!]
        for (i,item) in [b,control].enumerated(){_ = item.frame(at:0,lease:leases[i])}
        try require(b.snapshot==control.snapshot && b.snapshot.ride.history.ticks==0,"wait unchanged")
        for (i,h) in handles.enumerated(){
            h.newPrimary(leases[i]);guard let gas=h.begin(.gas,pad,leases[i])else{throw Fault(detail:"gas")}
            h.move(gas,.init(x:120,y:91),nil,leases[i])
        }
        for tick in stride(from:4,through:640,by:4){
            let a=b.frame(at:Double(tick)/120,lease:leases[0]),z=control.frame(at:Double(tick)/120,lease:leases[1])
            try require(a==z && a.committedTicks==4,"ghost changed physical frame")
            try require(b.ghostSample(for:a.state)==trace.sample(committedTick:a.state.ride.history.ticks,scope:scope),"sample from actual commits")
        }
        b.pause();let old=b.snapshot;_=b.frame(at:100,lease:leases[0])
        try require(b.snapshot==old,"paused stale frame")
        try b.reset();try require(b.ghostSample(for:b.snapshot)==nil && b.snapshot.ride.history.ticks==0,"retry drops old sample")
        try require(b.installAttackGhost(trace,tape:tape),"fresh qualified trace")
        b.focusLost();try require(b.ghostSample(for:b.snapshot)==nil,"focus drops ghost")
        b.leave();control.leave()
        print("GHOST_BINDING_ACTUAL_TOUCH_PASS 640 grouped ticks, zero player changes")
    }
}
