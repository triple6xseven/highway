import Foundation
@MainActor enum EightRouteChecks {
    enum Fault:Error{case refused(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Fault.refused(message)}}
    static func refusal(_ block:()throws->Void,_ label:String)throws {var declined=false;do{try block()}catch{declined=true};try require(declined,label)}
    static let build=NativeEditionBuild(version:"0.1.39",build:"70",canyonSource:String(repeating:"a",count:40),citySource:String(repeating:"a",count:40))!
    static func publication(_ e:Bool,_ a:Bool)->NativeSoloEditionMenuPublication {NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true,emberResourcesReady:e,auroraResourcesReady:a)}
    static func snapshot(_ e:Bool,_ a:Bool)throws->NativeSoloLaunchSnapshot {
        let owner=NativeModeSwitchOwner();var p=publication(e,a);try require(p.publish(eligible:true,owner:owner),"menu publish");guard let s=p.current(eligible:true,owner:owner)else{throw Fault.refused("menu snapshot")};return s
    }
    static func grid()throws {
        let base=try snapshot(false,false),ember=try snapshot(true,false),aurora=try snapshot(false,true),both=try snapshot(true,true)
        try require(base.offers.count==27 && ember.offers.count==31 && aurora.offers.count==31 && both.offers.count==35,"exact prior city and eight-route offers")
        for (k,v) in base.offers{try require(ember.offers[k]==v && aurora.offers[k]==v && both.offers[k]==v,"old menu changed")}
        var starts=0
        for index in 6...7 {
            let good=try NativeSoloPassChoice(index:index,layout:1,direction:1),bad=try NativeSoloPassChoice(index:index,layout:1,direction:-1),q:NativeSoloLaunchSnapshot.Qualification=index==6 ? .restrictedEmberPractice:.restrictedAuroraPractice
            let only=index==6 ? ember:aurora,other=index==6 ? aurora:ember
            try require(NativeSoloLaunchSnapshot.supportsMountainTrialRoute(index) && only.offers[.downhill(good)]==q && both.offers[.downhill(good)]==q && other.offers[.downhill(good)]==nil && base.offers[.downhill(good)]==nil && both.offers[.downhill(bad)]==nil,"independent practice resource gate")
            let choices:[(NativeSoloChoice,NativeSoloChoice,NativeSoloObjective)]=[(.downhill(good),.downhill(bad),.practice)]+NativeSoloObjective.allCases.map{(.mountainTrials(good,$0),.mountainTrials(bad,$0),$0)}
            for (choice,up,objective) in choices{
                try require(OriginalNativeMenuPolicy.exactOffer(choice,both)==choice && OriginalNativeMenuPolicy.exactOffer(choice,other)==nil && OriginalNativeMenuPolicy.exactOffer(up,both)==nil,"actual menu policy gate")
                let owner=NativeModeSwitchOwner();var pub=publication(true,true);try require(pub.publish(eligible:true,owner:owner),"fresh actual publication");let s=pub.current(eligible:true,owner:owner)!
                let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{req in
                    let effects=pub.admit(req,eligible:true,owner:owner);guard effects.count==1,case .prepare(let lease)=effects[0],let p=NativeDownhillPreparation(lease:lease,request:req),p.route.rawValue==index,p.objective==objective,!owner.acceptsInteraction(lease) else {return .refused};return .acceptedForPreparation
                })
                try require(gate.present()==s && (try gate.request(choice,from:s)) == .acceptedForPreparation,"actual exact route preparation")
                try refusal({_=try gate.request(choice,from:s)},"duplicate lease accepted");starts+=1
            }
        }
        for i in 8..<NativeSoloLaunchSource.routes.count{try require(!NativeSoloLaunchSnapshot.supportsMountainTrialRoute(i),"unqualified route enabled")}
        let c=try GroundedZxcSportLab.configuration(objective:.attack),er=try EmberPassRoute(mode:c.drivetrainMode),ar=try AuroraPassRoute(mode:c.drivetrainMode)
        let e=try ZxcSportTouchBinding(practiceRoute:.ember,objective:.attack),a=try ZxcSportTouchBinding(practiceRoute:.aurora,objective:.attack)
        for item in [e,a]{try require(item.attachForHostTest() != nil,"existing binding");item.foregrounded();item.focusGained()}
        let ep=try EmberRuntimePacket.make(state:e.snapshot,route:er),ap=try AuroraRuntimePacket.make(state:a.snapshot,route:ar)
        try require(ep.routeIndex==6 && ap.routeIndex==7 && ep.committedTick==0 && ap.committedTick==0 && ep.time==0 && ap.time==0 && ep.station==0 && ap.station==0,"actual exact initial packets")
        let ew=try EmberRollingRoad.build(packet:ep,route:er),aw=try AuroraRollingRoad.build(packet:ap,route:ar)
        try require(ew.vertices.count==3374 && aw.vertices.count==3374 && ew.indices.count==18720 && aw.indices.count==18720,"actual road geometry")
        try refusal({_=try EmberRuntimePacket.make(state:a.snapshot,route:er)},"cross route ember");try refusal({_=try AuroraRuntimePacket.make(state:e.snapshot,route:ar)},"cross route aurora")
        let ew0=try JSONSerialization.jsonObject(with:JSONEncoder().encode(ep)) as! [String:Any],aw0=try JSONSerialization.jsonObject(with:JSONEncoder().encode(ap)) as! [String:Any]
        for (key,value) in [("airborne",true as Any),("backing",true as Any),("routeIndex",5 as Any),("lateral",1.0 as Any),("brake",0.1 as Any)] {
            var x=ew0,y=aw0;x[key]=value;y[key]=value
            let eBad=try JSONDecoder().decode(EmberRuntimePacket.self,from:JSONSerialization.data(withJSONObject:x)),aBad=try JSONDecoder().decode(AuroraRuntimePacket.self,from:JSONSerialization.data(withJSONObject:y))
            try refusal({try EmberRuntimePacket.validate(eBad,route:er)},"bad Ember grid "+key);try refusal({try AuroraRuntimePacket.validate(aBad,route:ar)},"bad Aurora grid "+key)
        }
        e.leave();a.leave();print("EIGHT_ROUTE_ACTUAL_HOST_MENU_GRID_PASS",base.offers.count,ember.offers.count,aurora.offers.count,both.offers.count,starts,"12 packet refusals, excluded route8+")
    }
    struct Flight:Decodable{struct Step:Decodable{let command:PassAssistCommand};let steps:[Step];struct Summary:Decodable{struct First:Decodable{let tick:Int};let firstFlight:First};let summary:Summary}
    static func flight(_ file:String,_ index:Int)throws{
        let src=try JSONDecoder().decode(Flight.self,from:Data(contentsOf:URL(fileURLWithPath:file)));try require(src.summary.firstFlight.tick==321 && src.steps.count>=321,"actual original first flight")
        let route=try NativeDownhillPracticeRoute(index:index,layout:1,direction:1),cfg=try GroundedZxcSportLab.configuration()
        var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var pb=try NativePracticePBOwner(route:route,initial:ride.snapshot)
        for (i,s) in src.steps.prefix(321).enumerated(){let prior=ride.snapshot,r=ride.step(s.command);if i<320{try require(r.disposition == .advanced && r.committedTick==i+1,"actual native prefix");try require((try pb.observe(route:route,committed:ride.snapshot))==nil,"early PB finish") }else{try require(i==320 && r.disposition != .advanced && ride.snapshot==prior && pb.presentation.valid,"atomic unsupported flight; no finish")}}
        print("EIGHT_ROUTE_ACTUAL_FLIGHT_PB_REFUSAL",index,ride.snapshot.history.ticks,"original air at321, no committed state or record")
    }
    static func records(_ old:String,_ e:String,_ a:String,_ output:String)throws{
        let paths=[(5,old,"route5-attack-clean.attack.json"),(6,e,"route6-attack-clean.attack.json"),(7,a,"route7-attack-clean.attack.json")];let folder=URL(fileURLWithPath:output);let store=NativeSoloRecordStore(directory:folder);var saved=[(NativeSoloTougeScope,Data,URL)]()
        for (index,root,name) in paths{
            let scope=try NativeSoloTougeScope(index:index,direction:.downhill),raw=try Data(contentsOf:URL(fileURLWithPath:root).appendingPathComponent(name)),tape=try NativeSoloAttackTape.decode(raw,scope:scope)
            var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !replay.advance(maximum:128){}
            guard let q=replay.qualified,let trace=replay.ghost,trace.matches(tape) else{throw Fault.refused("verified original replay")}
            try require(try store.attackCandidate(scope)==nil && (try store.saveAttack(q,incumbent:nil,isCurrent:{true})),"new route-specific attack PB")
            for (prior,bytes,url) in saved {
                try require((try Data(contentsOf:url))==bytes,"old route attack record modified")
                let wrong=try NativeSoloAttackTape.decode(raw,scope:prior)
                try refusal({var other=try NativeDownhillTrialReplay(tape:wrong,captureGhost:true);while try !other.advance(maximum:128){}},"foreign route ghost accepted")
            }
            let path=folder.appendingPathComponent("Highway.SoloRecords.v1").appendingPathComponent(scope.keyStem+"_attack.hgsr");saved.append((scope,try Data(contentsOf:path),path));print("EIGHT_ROUTE_CROSS_SCOPE_ATTACK_PB_PASS",index,q.penalizedTicks,trace.rawTicks)
        }
    }
}
