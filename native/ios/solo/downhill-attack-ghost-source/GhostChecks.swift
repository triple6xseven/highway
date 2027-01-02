import Foundation
@main @MainActor enum GhostChecks {
    struct Fault:Error{let detail:String}
    struct Fixture:Decodable {
        struct Step:Decodable {struct Expected:Decodable{let ground:GroundedPassState,history:GroundedRideHistory};let expected:Expected}
        let steps:[Step]
    }
    struct Oracle:Decodable {
        struct Pose:Decodable{let s,x,v,vx,roll,pitch,deflection,wheelAngle,brake,airY:Double;let alive:Bool}
        struct View:Decodable{let visible:Bool;let coverage:[Double]?}
        struct Row:Decodable{let tick,consumed:Int;let ghost,local:Pose;let view120:View}
        struct Case:Decodable{let index:Int;let ghostID:String;let targetRawTicks,targetHits,verifiedBestTicks:Int;let poses:[Row]}
        struct Boundary:Decodable{let id:String;let d,x,y,traffic:Double;let back,alive:Bool;let view:View}
        let sourceRevision,sourceTree:String;let cases:[Case],boundaries:[Boundary]
    }
    static func require(_ yes:@autoclosure ()->Bool,_ what:String)throws {if !yes(){throw Fault(detail:what)}}
    static func same(_ a:Double,_ b:Double,_ what:String)throws {
        try require(a.isFinite && b.isFinite && abs(a-b)<=max(1e-7,abs(b)*2e-10),what+" \(a) vs \(b)")
    }
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),d=JSONDecoder()
        let oracle=try d.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        try require(oracle.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && oracle.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && oracle.cases.count==7 && oracle.boundaries.count==15,"oracle identity")
        var oracleRows=0
        let files=try FileManager.default.contentsOfDirectory(at:root,includingPropertiesForKeys:nil).filter{$0.path.hasSuffix(".attack.json")}.sorted{$0.path<$1.path}
        try require(files.count==12,"original tapes")
        var count=0,comparisons=0
        for file in files {
            let stem=file.lastPathComponent.replacingOccurrences(of:".attack.json",with:"")
            let route=Int(String(stem.dropFirst(5).prefix(1)))!
            let scope=try NativeSoloTougeScope(index:route,direction:.downhill)
            let tape=try NativeSoloAttackTape.decode(Data(contentsOf:file),scope:scope)
            var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
            try require(replay.ghost==nil,"no initial authority")
            while try !replay.advance(maximum:128){try require(replay.ghost==nil && replay.qualified==nil,"no partial authority")}
            guard let trace=replay.ghost,let q=replay.qualified,let initial=trace.sample(committedTick:0,scope:scope)else{throw Fault(detail:"missing trace")}
            try require(trace.matches(tape) && trace.rawTicks==tape.ticks && trace.hits==tape.hits && trace.penalizedTicks==q.penalizedTicks && initial.station==0 && initial.lateral==0 && initial.speed==0,"identity")
            let fixture=try d.decode(Fixture.self,from:Data(contentsOf:root.appendingPathComponent(stem+".json")))
            try require(fixture.steps.count==trace.rawTicks,"step count")
            for (i,s) in fixture.steps.enumerated(){
                guard let p=trace.sample(committedTick:i+1,scope:scope)else{throw Fault(detail:"missing pose")}
                let g=s.expected.ground,m=g.motion,b=g.suspension,a=g.assists
                for (value,expected) in [(p.station,m.s),(p.lateral,m.x),(p.speed,hypot(m.v,m.vx)),(p.roll,b.roll),(p.pitch,b.pitch),(p.travel,b.deflection),(p.wheelRack,a.wheelAngle),(p.brake,a.brake)]{
                    try same(value,expected,stem+" \(i+1)");comparisons+=1
                }
            }
            for c in oracle.cases where c.ghostID==stem {
                try require(c.index==route && c.targetRawTicks==tape.ticks && c.targetHits==tape.hits && c.verifiedBestTicks==trace.penalizedTicks,"oracle identity "+stem)
                for row in c.poses {
                    guard row.consumed==min(row.tick,tape.ticks),let p=trace.sample(committedTick:row.tick,scope:scope)else{throw Fault(detail:"oracle sample")}
                    let g=row.ghost,l=row.local
                    for (a,b) in [(p.station,g.s),(p.lateral,g.x),(p.speed,hypot(g.v,g.vx)),(p.roll,g.roll),(p.pitch,g.pitch),(p.travel,g.deflection),(p.wheelRack,g.wheelAngle),(p.brake,g.brake)]{try same(a,b,"oracle "+stem+" \(row.tick)")}
                    let coverage=NativeAttackGhostVisibility.coverage(playerStation:l.s,playerLateral:l.x,playerAir:l.airY,ghostStation:g.s,ghostLateral:g.x,ghostAir:g.airY,
                        trafficEnd:298,facingBehind:false,alive:g.alive,damageFlicker:false)
                    try require((coverage>0)==row.view120.visible,"actual source visibility "+stem+" \(row.tick)")
                    try same(coverage,row.view120.coverage?.last ?? 0,"actual source coverage")
                    oracleRows+=1
                }
            }
            let final=trace.sample(committedTick:tape.ticks,scope:scope)
            try require(final != nil && final==trace.sample(committedTick:tape.ticks+240*tape.hits+1,scope:scope),"freeze raw not corrected")
            let other=try NativeSoloTougeScope(index:(route+1)%5,direction:.downhill)
            let wrong=try NativeSoloAttackTape.decode(tape.originalJSON,scope:other) // legacy layout shared is format-only
            try require(!trace.matches(wrong) && trace.sample(committedTick:1,scope:other)==nil && trace.sample(committedTick:-1,scope:scope)==nil,"scope leak")
            print("ACTUAL_GHOST_HOST",stem,tape.ticks,tape.hits,trace.penalizedTicks)
            count+=tape.ticks
        }
        try require(count==146548,"original actual tape ticks")
        // Native source's exact no-ghost, overlap and fading boundaries.
        func visible(_ d:Double,_ x:Double,_ rear:Bool=false)->Double {
            NativeAttackGhostVisibility.coverage(playerStation:100,playerLateral:0,playerAir:0,ghostStation:100+d,ghostLateral:x,ghostAir:0,trafficEnd:298,facingBehind:rear,alive:true,damageFlicker:false)
        }
        try require(visible(0,0)==0 && visible(4.39,1.89)==0 && visible(4.41,0)==1 && visible(0,1.91)==1 && visible(-15,0)==1 && visible(-15.01,0)==0 && visible(298,2)==0 && visible(-20,2,true)==1,"coverage boundaries")
        try same(visible(298*(1+0.73)/2,3),0.5,"fade midpoint")
        for b in oracle.boundaries {
            let coverage=NativeAttackGhostVisibility.coverage(playerStation:0,playerLateral:0,playerAir:0,ghostStation:b.d,ghostLateral:b.x,ghostAir:b.y,trafficEnd:b.traffic,facingBehind:b.back,alive:b.alive,damageFlicker:false)
            try require((coverage>0)==b.view.visible,"oracle boundary "+b.id)
            try same(coverage,b.view.coverage?.last ?? 0,"oracle boundary coverage "+b.id)
        }
        try require(oracleRows==875,"source samples count")
        print("GHOST_HOST_PARITY",files.count,count,comparisons,MemoryLayout<NativeDownhillGhostPose>.stride)
        print("GHOST_SOURCE_VISIBILITY",oracleRows,oracle.boundaries.count)
        try GhostBindingChecks.run(root:root)
    }
}
