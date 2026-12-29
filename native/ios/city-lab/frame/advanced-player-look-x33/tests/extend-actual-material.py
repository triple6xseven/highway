#!/usr/bin/env python3
# Extend the EXACT existing replay with order observations, without editing
# its tracked source or inventing a second physical simulation.
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=p.read_bytes();assert hashlib.sha256(raw).hexdigest()=='6ca766144f7a8f5c43ad15687f567aee422c9ccb136f2119da8a5108794a5fd9'
s=raw.decode()
def add(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b,1)
add('@main private struct AdvancedMaterialChecks {','''private struct ActualOrderTape:Decodable {
    struct Row:Decodable{let trace:String;let tick,warp:Int;let phase,order:String}
    let rows:[Row]
}
private struct DamageTape:Decodable {
    struct Expected:Decodable{let ticks:Int;let pose:CityMotionPose}
    struct Row:Decodable{let command:PassAssistCommand;let expected:Expected}
    struct Trace:Decodable{let name:String;let start:CitySessionStart;let rows:[Row]}
    let traces:[Trace]
}
@main private struct AdvancedMaterialChecks {''')
add('args.count==8,','args.count==10,')
add('var stats=Stats()','''var stats=Stats()
        let orderTape=try d.decode(ActualOrderTape.self,from:Data(contentsOf:url(8)))
        var cursor=0,glowFirst=0,opticsFirst=0,orderNegative=0,primeCount=0
        func rejectOrder(_ reason:CityX33TransparentOrderError,_ label:String,_ body:()throws->Void)throws{
            do{try body();throw Fail(label+" accepted")}catch let e as CityX33TransparentOrderError{try require(e==reason,label+" wrong refusal \\(e)");orderNegative+=1}
        }''')
add('var run=try pose.begin(),index=0','''let order=CityX33TransparentOrderOwner(materialOwner:owner)
            var run=try pose.begin(),index=0''')
add('if want.allowed {\n                        let accepted=', '''let witness=orderTape.rows[cursor];cursor+=1
                    try require(witness.trace==trace.name&&witness.tick==ref.tick&&witness.warp==ref.warp&&witness.phase==ref.phase,"actual order source row identity")
                    if want.allowed {
                        let accepted=''')
add('lastFrame=accepted;stats.allowed+=1','''if index==0 {try order.prime(accepted);primeCount+=1;try order.prime(accepted)}
                        if let oldFrame {try rejectOrder(.stale,"prior accepted actual camera/material"){_=try order.withActualMaterialForHost(oldFrame,look:oldFrame.look)}}
                        let selected=try order.withActualMaterialForHost(accepted,look:accepted.look)
                        if selected == .glowThenOptics{glowFirst+=1;try require(witness.order=="glowThenOptics","typed actual source order")}
                        else{opticsFirst+=1;try require(witness.order=="opticsThenGlow","typed actual source order")}
                        if index==1 {
                            let late=CityX33TransparentOrderOwner(materialOwner:owner)
                            try rejectOrder(.unprimed,"late prime"){try late.prime(accepted)}
                            try rejectOrder(.unprimed,"late lazy priming"){_=try late.withActualMaterialForHost(accepted,look:accepted.look)}
                        }
                        if stats.samples==0 {
                            try rejectOrder(.stale,"revoked scope"){_=try order.withActualMaterialForHost(accepted,look:accepted.look,current:{false})}
                            let foreign=try need(foreignLook.capture(),"actual foreign stock")
                            try rejectOrder(.stale,"foreign equal-value stock owner"){_=try order.withActualMaterialForHost(accepted,look:foreign)}
                            let other=CityX33TransparentOrderOwner(materialOwner:foreignMaterial)
                            try rejectOrder(.stale,"foreign actual material owner prime"){try other.prime(accepted)}
                            // Callback at both pre/post-read checks cannot
                            // retire or recursively derive a second order.
                            var nested=0
                            let value=try order.withActualMaterialForHost(accepted,look:accepted.look,current:{
                                do{try order.retire();return false}catch CityX33TransparentOrderError.nested{nested+=1}catch{return false}
                                do{_=try order.withActualMaterialForHost(accepted,look:accepted.look);return false}catch CityX33TransparentOrderError.nested{nested+=1}catch{return false}
                                return true
                            })
                            try require(value==selected&&nested==4,"nested scope retirement/preparation");orderNegative+=nested
                            var currentReads=0
                            try rejectOrder(.stale,"revoked after actual read"){_=try order.withActualMaterialForHost(accepted,look:accepted.look,current:{currentReads+=1;return currentReads==1})}
                        }
                        lastFrame=accepted;stats.allowed+=1''')
add('try owner.retire();if let frame=lastFrame','''try order.retire();if let frame=lastFrame{try rejectOrder(.retired,"retired sort authority"){_=try order.withActualMaterialForHost(frame,look:frame.look)}}
            try owner.retire();if let frame=lastFrame''')
add('let a=try next(true),first=try need(owner.sample(a),"initial stock material"),bTicket=', '''let a=try next(true),first=try need(owner.sample(a),"initial stock material"),order=CityX33TransparentOrderOwner(materialOwner:owner)
        try order.prime(first)
        let bTicket=''' )
add('let b=try next();try reject(.unsupportedLook,','''try rejectOrder(.stale,"committed unsupported kit prior stock order"){_=try order.withActualMaterialForHost(first,look:first.look)}
        let b=try next();try reject(.unsupportedLook,''')
add('let high=try next(false,410);','''try rejectOrder(.stale,"A→B→A stale stock generation"){_=try order.withActualMaterialForHost(first,look:first.look)}
        _=try order.withActualMaterialForHost(validA,look:validA.look)
        let high=try next(false,410);''')
add('print("X32 advanced same-camera material PASS','''try require(cursor==3080&&orderTape.rows.count==3080&&primeCount==18&&glowFirst+opticsFirst==2702,"typed actual source order coverage")
        print("X33 typed actual replay order rows=\\(glowFirst+opticsFirst), primed=\\(primeCount), negatives before lamp=\\(orderNegative)")
        // Genuine original lamp6033 input: native advanced admitted physical
        // response must damage the same lamp. Warm cache remains authoritative;
        // an initially damaged source view cannot fabricate the cold sphere.
        let damageTape=try d.decode(DamageTape.self,from:Data(contentsOf:url(9))),lamp=try need(damageTape.traces.first{$0.name=="local-lamp6033"},"actual source lamp tape")
        for cold in [false,true] {
            let s=try fresh(lamp.start,west,traffic)
            let pose=try CityAdvancedVehiclePoseBinding(session:s,lease:s.lease),camera=CityAdvancedChaseCamera(binding:pose,world:world)
            let look=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),material=CityAdvancedClearMaterialOwner(camera:camera,appearance:look)
            let order=CityX33TransparentOrderOwner(materialOwner:material)
            let run=try pose.begin()
            func next(_ reset:Bool,_ dt:Double)throws->CityAdvancedClearMaterialFrame {
                let c=try need(camera.sample(displaySeconds:dt,resetView:reset,width:896,height:414,reach:292+172*0.08,poseRun:run){d,r in try pose.sample(run:run,displaySeconds:d,resetView:r)},"real damage source camera")
                return try need(material.sample(c),"real damage source material")
            }
            if !cold{let first=try next(true,0);try order.prime(first);_=try order.withActualMaterialForHost(first,look:first.look)}
            for row in lamp.rows.prefix(24){let accepted=try s.step(row.command,lease:s.lease),a=accepted.pose.body,b=row.expected.pose.body
                try require(accepted.ticks==row.expected.ticks&&accepted.pose.time==row.expected.pose.time&&abs(a.x-b.x)<2e-8&&abs(a.z-b.z)<2e-8&&abs(a.altitude-b.altitude)<2e-8,"actual original street response tick/body")
            }
            try require(s.snapshot.ticks==24&&s.snapshot.streetHistory.total==1&&s.snapshot.streetHistory.active.contains{$0.id==6033},"actual native original lamp6033 tick24")
            let hit=try next(cold,cold ? 0:1.0/60)
            if cold {try rejectOrder(.unprimed,"cold actually damaged first source frame"){try order.prime(hit)};try rejectOrder(.unprimed,"cold actually damaged lazy sort"){_=try order.withActualMaterialForHost(hit,look:hit.look)}}
            else{_=try order.withActualMaterialForHost(hit,look:hit.look)}
        }
        print("X33 typed actual material authority PASS candidate source views=\\(glowFirst+opticsFirst), glow-first=\\(glowFirst), optics-first=\\(opticsFirst), primed=\\(primeCount), negatives=\\(orderNegative), warm native lamp6033 tick24 admitted, cold damaged first refused. Host only; full Stage Candidate scope independently required.")
        print("X32 advanced same-camera material PASS''')
out.write_text(s)
