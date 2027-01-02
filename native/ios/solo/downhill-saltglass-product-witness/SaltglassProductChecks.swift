import Foundation
@main @MainActor enum SaltglassProductChecks {
    enum Fault:Error{case refused(String)}
    struct Expected:Decodable{let ground:GroundedPassState,history:GroundedRideHistory;struct Crest:Decodable{let airborne:Bool;let airY,airV:Double;let landings:Int};let crest:Crest}
    struct World:Decodable{let x,y,z:Double}
    struct Drive:Decodable{struct Step:Decodable{let command:PassAssistCommand,expected:Expected,world:World};let steps:[Step]}
    struct Trial:Decodable{struct Step:Decodable{let rawCommand,command:PassAssistCommand,expected:Expected,world:World};struct Summary:Decodable{let ticks,hits,score,bestChain,penalizedTicks:Int};let steps:[Step],summary:Summary}
    struct RibbonPlan:Decodable{let columns,sourceRollingRows,sourceRollingIndices,rowCount,rowStride:Int;let sourceCrossSectionUV:[Float];let firstStation,lastStation:Int;let worldRowsSHA,sourceIndexSHA,sourceUVSHA:String;let lapTranslation:[Double]}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Fault.refused(message)}}
    static func refuses(_ f:()throws->Void,_ label:String)throws{var fail=false;do{try f()}catch{fail=true};try require(fail,label)}
    static let build=NativeEditionBuild(version:"0.1.40",build:"71",canyonSource:String(repeating:"a",count:40),citySource:String(repeating:"a",count:40))!
    static func publication(_ salt:Bool)->NativeSoloEditionMenuPublication{.init(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true,emberResourcesReady:true,auroraResourcesReady:true,saltglassResourcesReady:salt)}
    static func grid()throws{
        func snapshot(_ ready:Bool)throws->NativeSoloLaunchSnapshot{let owner=NativeModeSwitchOwner();var p=publication(ready);try require(p.publish(eligible:true,owner:owner),"menu publication");guard let s=p.current(eligible:true,owner:owner)else{throw Fault.refused("menu snapshot")};return s}
        let old=try snapshot(false),new=try snapshot(true);try require(old.offers.count==35 && new.offers.count==39,"prior 35 and Saltglass actual four offers \(old.offers.count) \(new.offers.count)");for (k,v) in old.offers{try require(new.offers[k]==v,"old menu changed")}
        let good=try NativeSoloPassChoice(index:8,layout:2,direction:1),bad=try NativeSoloPassChoice(index:8,layout:2,direction:-1);try refuses({_=try NativeSoloPassChoice(index:8,layout:1,direction:1)},"layout1 alias");try require(NativeSoloLaunchSnapshot.supportsMountainTrialPass(good) && !NativeSoloLaunchSnapshot.supportsMountainTrialPass(bad),"typed source direction/layout gate")
        for i in 9..<NativeSoloLaunchSource.routes.count {try require(!NativeSoloLaunchSnapshot.supportsMountainTrialRoute(i),"unqualified route \(i)")}
        let choices:[(NativeSoloChoice,NativeSoloChoice,NativeSoloObjective)]=[(.downhill(good),.downhill(bad),.practice)]+NativeSoloObjective.allCases.map{(.mountainTrials(good,$0),.mountainTrials(bad,$0),$0)}
        var starts=0
        for (choice,up,objective) in choices{try require(OriginalNativeMenuPolicy.exactOffer(choice,new)==choice && OriginalNativeMenuPolicy.exactOffer(choice,old)==nil && OriginalNativeMenuPolicy.exactOffer(up,new)==nil,"exact current offer");let owner=NativeModeSwitchOwner();var p=publication(true);try require(p.publish(eligible:true,owner:owner),"fresh pub");let s=p.current(eligible:true,owner:owner)!
            let gate=NativeSoloLaunchGate(owner:p.ownerID,currentSnapshot:{p.current(eligible:true,owner:owner)},admit:{req in let effects=p.admit(req,eligible:true,owner:owner);guard effects.count==1,case .prepare(let lease)=effects[0],let prep=NativeDownhillPreparation(lease:lease,request:req),prep.route == .saltglass,prep.route.layout==2,prep.objective==objective,!owner.acceptsInteraction(lease) else{return .refused};return .acceptedForPreparation})
            try require(gate.present()==s && (try gate.request(choice,from:s)) == .acceptedForPreparation,"actual named Saltglass preparation");try refuses({_=try gate.request(choice,from:s)},"duplicate old lease");starts+=1
        }
        let c=try GroundedZxcSportLab.configuration(),road=try SaltglassPassRoute(mode:c.drivetrainMode),b=try ZxcSportTouchBinding(practiceRoute:.saltglass),foreign=try ZxcSportTouchBinding(practiceRoute:.ember)
        for r in [b,foreign]{try require(r.attachForHostTest() != nil,"actual binding");r.foregrounded();r.focusGained()}
        let p=try SaltglassRuntimePacket.make(state:b.snapshot,route:road);try require(p.routeID=="ridge8"&&p.routeIndex==8&&p.layout==2&&p.committedTick==0&&p.station==0&&p.time==0,"Saltglass own grid")
        try refuses({_=try SaltglassRuntimePacket.make(state:foreign.snapshot,route:road)},"foreign source snapshot refused")
        let oldPacket=try JSONSerialization.jsonObject(with:JSONEncoder().encode(p)) as! [String:Any]
        for (key,value) in [("airborne",true as Any),("backing",true as Any),("routeIndex",6 as Any),("layout",1 as Any),("direction",-1 as Any),("lateral",1.0 as Any),("brake",0.1 as Any),("airPitch",0.1 as Any),("rigidRoll",0.1 as Any)]{var x=oldPacket;x[key]=value;let wrong=try JSONDecoder().decode(SaltglassRuntimePacket.self,from:JSONSerialization.data(withJSONObject:x));try refuses({try SaltglassRuntimePacket.validate(wrong,route:road)},"wrong packet \(key)")}
        b.leave();foreign.leave();print("SALTGLASS_NINE_ROUTE_PRIVATE_MENU_GRID_PASS prior=35 new=39 preparations=\(starts) packetRefusals=10 otherLayout2Unavailable=true noUIKit=true")
    }
    static func ribbon(_ source:URL,_ out:URL)throws {
        let dec=JSONDecoder(),plan=try dec.decode(RibbonPlan.self,from:Data(contentsOf:source.appendingPathComponent("SaltglassRibbonPlan.json"))),raw=try Data(contentsOf:source.appendingPathComponent("SaltglassRibbonRows.bin")),c=try GroundedZxcSportLab.configuration(),road=try SaltglassPassRoute(mode:c.drivetrainMode)
        try require(plan.columns==14&&plan.sourceRollingRows==241&&plan.sourceRollingIndices==18720&&plan.rowCount==3601&&plan.rowStride==176&&plan.firstStation == -2400&&plan.lastStation==4800 && plan.sourceCrossSectionUV==SaltglassRouteData.crossSection&&raw.count==plan.rowCount*plan.rowStride,"original source ribbon shape")
        let bytes=[UInt8](raw);func word(_ i:Int)->UInt32{UInt32(bytes[i])|UInt32(bytes[i+1])<<8|UInt32(bytes[i+2])<<16|UInt32(bytes[i+3])<<24};func wide(_ i:Int)->Double{var n:UInt64=0;for k in 0..<8{n|=UInt64(bytes[i+k])<<UInt64(8*k)};return Double(bitPattern:n)}
        var exact=0,numeric=0,maxDelta=0.0
        for i in 0..<plan.rowCount{let o=i*plan.rowStride,s=wide(o),p=try road.point(at:s,lateral:0),h=try road.heading(at:s),co=cos(h),sn=sin(h);try require(s==Double(plan.firstStation+2*i),"source station row")
            for k in 0..<14 {let x=Double(plan.sourceCrossSectionUV[2*k]),y=Double(plan.sourceCrossSectionUV[2*k+1]),values=[Float(p.x+co*x),Float(p.y+y),Float(p.z+sn*x)]
                for j in 0..<3 {let q=Float(bitPattern:word(o+8+(k*3+j)*4)),d=abs(Double(values[j])-Double(q));numeric+=1;if values[j].bitPattern==q.bitPattern{exact+=1};maxDelta=max(maxDelta,d);try require(d<=0.0005,"independent original world ribbon row \(i)/\(k)/\(j) \(d)")}
            }
        }
        let ride=try GroundedSaltglassRide(vehicleID:31,configuration:c),p=try SaltglassRuntimePacket.make(ride:ride,route:road),ribbon=try SaltglassRollingRoad.build(packet:p,route:road)
        try require(ribbon.vertices.count==3374&&ribbon.indices.count==18720&&ribbon.origin.x==0&&ribbon.origin.y==0&&ribbon.origin.z==0,"actual initial source ribbon")
        var gridMax=0.0,gridN=0
        for i in 0..<241 {let station=(i-16)*2,index=(station+2400)/2;for k in 0..<14 {let v=ribbon.vertices[i*14+k];for j in 0..<3 {let q=Float(bitPattern:word(index*176+8+(k*3+j)*4)),d=abs(Double(v.xyz[j])-Double(q));gridMax=max(gridMax,d);gridN+=1;try require(d<=0.0005,"actual rolling vertex \(i)/\(k)/\(j)")}}}
        var topology=Data();for v in ribbon.indices{topology.append(UInt8(v&255));topology.append(UInt8(v>>8))};try topology.write(to:out.appendingPathComponent("native-rolling-indices.bin"));print("SALTGLASS_ACTUAL_RIBBON_SOURCE_PASS denseRows=\(plan.rowCount) numeric=\(numeric) exactBits=\(exact) max=\(maxDelta) liveGridNumeric=\(gridN) liveGridMax=\(gridMax)")
    }
    static func extended(_ source:URL)throws {
        let d=try JSONDecoder().decode(Drive.self,from:Data(contentsOf:source.appendingPathComponent("clean.json"))),c=try GroundedZxcSportLab.configuration(),r=try SaltglassPassRoute(mode:c.drivetrainMode)
        var ride=try GroundedSaltglassRide(vehicleID:31,configuration:c),checked=0,last=0.0,seam=0,maxWorld=0.0,roadChecks=0
        for (i,s) in d.steps.enumerated(){let receipt=ride.step(s.command);try require(receipt.disposition == .advanced && receipt.committedTick==i+1,"actual native original extended ride \(i+1) \(receipt.disposition)");let p=try SaltglassRuntimePacket.make(ride:ride,route:r);let delta=max(abs(p.world.x-s.world.x),abs(p.world.y-s.world.y),abs(p.world.z-s.world.z));try require(delta<1e-6&&abs(p.station-s.expected.ground.motion.s)<1e-6&&abs(p.lateral-s.expected.ground.motion.x)<1e-6&&p.hits==s.expected.history.hits,"original committed packet \(i+1)");checked+=1;maxWorld=max(delta,maxWorld)
            if last<2400 && p.station>=2400{seam=i+1;let lap=try r.point(at:2400,lateral:0),off=try SaltglassRenderDomain.offset(station:p.station,route:r);try require(off==SIMD3(lap.x,lap.y,lap.z),"exact seam lap translation")}
            if i%1000==0 || i+1==seam || i==d.steps.count-1{let rr=try SaltglassRollingRoad.build(packet:p,route:r),lamp=Layout2Lamp.make(p);try require(rr.vertices.count==3374&&rr.indices.count==18720&&[lamp.origin.x,lamp.origin.y,lamp.origin.z,lamp.origin.w].allSatisfy{$0.isFinite},"actual source rolling ribbon/lamp");roadChecks+=1};last=p.station
        }
        try require(checked==d.steps.count && seam>0&&last>=2500,"real periodic seam original ride");print("SALTGLASS_ACTUAL_PERIODIC_RIDE_PASS ticks=\(checked) seam=\(seam) final=\(last) maxWorld=\(maxWorld) roadChecks=\(roadChecks)")
    }
    static func binding(_ root:URL)throws {
        let d=try JSONDecoder().decode(Trial.self,from:Data(contentsOf:root.appendingPathComponent("route8-attack-drift.json"))),scope=try NativeSoloTougeScope(index:8,direction:.downhill),tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route8-attack-rail.attack.json")),scope:scope)
        var verified=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !verified.advance(maximum:128){try require(verified.ghost==nil,"partial trace")} ;guard let trace=verified.ghost else{throw Fault.refused("qualified source target")}
        let route=try NativeDownhillPracticeRoute(index:8,layout:2,direction:1),c=try GroundedZxcSportLab.configuration(objective:.attack),road=try SaltglassPassRoute(mode:c.drivetrainMode),b=try ZxcSportTouchBinding(practiceRoute:route,objective:.attack),z=try ZxcSportTouchBinding(practiceRoute:route,objective:.attack),pair=[b,z]
        let title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],pad=NativeInputPoint(x:120,y:120)
        var handles:[NativeArrowSurfaceHandlers<GroundedFrameLease>]=[];for item in pair{guard let h=item.attachForHostTest()else{throw Fault.refused("actual binding attach")};handles.append(h);item.foregrounded();item.focusGained();try require(item.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"actual binding layout")}
        b.setGhostRenderingAvailable(true);try require(b.installAttackGhost(trace,tape:tape),"actual qualified target")
        var leases:[GroundedFrameLease]=[],gas:[NativeTouchReceipt]=[],brake:[NativeTouchReceipt]=[],hand:[NativeTouchReceipt]=[],steer:[NativeTouchReceipt?]=[nil,nil],last=0.0,count=0,tail=0;var expected=Data();expected.reserveCapacity(d.steps.count*5)
        for (i,item) in pair.enumerated(){try require(item.resume(),"actual Resume");guard let lease=item.frameLease else{throw Fault.refused("actual lease")};leases.append(lease);_=item.frame(at:0,lease:lease);let h=handles[i];h.newPrimary(lease);guard let g=h.begin(.gas,pad,lease),let br=h.begin(.brake,pad,lease),let hb=h.begin(.handbrake,pad,lease)else{throw Fault.refused("actual pedal handles")};gas.append(g);brake.append(br);hand.append(hb)}
        for (i,s) in d.steps.enumerated(){let cmd=s.rawCommand,t=i+1;try require([Double(-1),0,1].contains(cmd.steer)&&[Double(0),1].contains(cmd.throttle)&&[Double(0),1].contains(cmd.brake)&&[Double(0),1].contains(cmd.handbrake) && !cmd.nitro,"original strict digital held controls")
            for j in 0..<2 {let h=handles[j],e=leases[j];if cmd.steer != last{if let r=steer[j]{h.end(r,.ended,nil,e)};steer[j]=cmd.steer<0 ? h.begin(.left,pad,e):cmd.steer>0 ? h.begin(.right,pad,e):nil};h.move(gas[j],.init(x:120,y:60+60*cmd.throttle),nil,e);h.move(brake[j],.init(x:120,y:60+60*cmd.brake),nil,e);h.move(hand[j],.init(x:120,y:60+60*cmd.handbrake),nil,e)};last=cmd.steer
            let a=b.frame(at:Double(t)/120,lease:leases[0]),q=z.frame(at:Double(t)/120,lease:leases[1]);try require(a==q && a.committedTicks==1 && a.state.pose.practiceRoute==route && !a.state.pose.airborne,"actual paired frame \(t) commits \(a.committedTicks) phase \(a.state.phase)");count+=1
            let f=try SaltglassRuntimePacket.make(state:a.state,route:road);try require(abs(f.station-s.expected.ground.motion.s)<1e-6&&abs(f.lateral-s.expected.ground.motion.x)<1e-6&&abs(f.world.x-s.world.x)<1e-6&&abs(f.world.y-s.world.y)<1e-6&&abs(f.world.z-s.world.z)<1e-6,"actual original binding packet \(t) source station \(s.expected.ground.motion.s) got \(f.station)")
            let ghost=b.ghostSample(for:a.state);try require(ghost==trace.sample(committedTick:t,scope:scope),"verified trace \(t)");if t>trace.rawTicks{tail+=1}
            expected.append(contentsOf:try NativeDownhillTrialRun.packed(cmd))
        }
        guard let t=b.trial,let result=t.result,let zr=z.trial?.result else{throw Fault.refused("actual product terminal")};let e=d.summary;try require(result==zr && result.valid && result.ticks==e.ticks&&result.hits==e.hits&&result.score==e.score&&result.bestChain==e.bestChain&&result.correctedTicks==e.penalizedTicks&&b.frameLease==nil&&z.frameLease==nil,"source actual terminal receipt")
        let actual=try t.attackTape(),wire=try JSONSerialization.jsonObject(with:actual.originalJSON) as! [String:Any],original=try JSONSerialization.jsonObject(with:Data(contentsOf:root.appendingPathComponent("route8-attack-drift.attack.json"))) as! NSDictionary;try require(Data(base64Encoded:wire["inputs"] as! String)==expected && (wire as NSDictionary)==original,"actual held input consumed source wire")
        let terminal=b.snapshot;_=b.frame(at:Double(count+1)/120,lease:leases[0]);try require(b.snapshot==terminal,"terminal stale frame");try b.reset();try require(b.ghostSample(for:b.snapshot)==nil&&b.snapshot.ride.history.ticks==0,"fresh retry scope");b.leave();z.leave()
        print("SALTGLASS_ACTUAL_DIGITAL_BINDING_GHOST_PACKET_PASS ticks=\(count) score=\(result.score) hits=\(result.hits) corrected=\(result.correctedTicks) rawGhostFreeze=\(tail) noUIKitGPU=true")
    }
    static func main()throws {let a=CommandLine.arguments,d=URL(fileURLWithPath:a[1]),s=URL(fileURLWithPath:a[2]),out=URL(fileURLWithPath:a[3]);try grid();try ribbon(s,out);try extended(d);try binding(URL(fileURLWithPath:a[4]))}
}
