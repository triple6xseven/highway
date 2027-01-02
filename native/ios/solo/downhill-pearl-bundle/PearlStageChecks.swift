import Foundation

/// Actual existing menu gate, exclusive family owner and typed practice adapter.
/// No UIKit/Metal/drawable claim from this host test.
@main enum PearlStageChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    struct Step:Decodable {let command:PassAssistCommand,expected:GroundedRideSnapshot,world:PearlRoadPoint}
    struct Drive:Decodable {let steps:[Step],sourceRevision:String}
    static func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(description:what)}}
    struct OriginalCompare {
        var numeric=0,maxAbsolute=0.0
        mutating func all(_ actual:Any,_ expected:Any,_ field:String)throws {
            try PearlStageChecks.require(Swift.type(of:actual)==Swift.type(of:expected),"type \(field)")
            if let a=actual as? Double,let e=expected as? Double,Swift.type(of:actual)==Double.self {let d=abs(a-e);try PearlStageChecks.require(a.isFinite&&e.isFinite&&d<=max(1e-7,abs(e)*2e-10),"value \(field) \(a) vs \(e)");numeric+=1;maxAbsolute=max(maxAbsolute,d);return}
            if Swift.type(of:actual)==Bool.self {try PearlStageChecks.require((actual as? Bool)==(expected as? Bool),field);return}
            if Swift.type(of:actual)==Int.self {try PearlStageChecks.require((actual as? Int)==(expected as? Int),field);return}
            if Swift.type(of:actual)==String.self {try PearlStageChecks.require((actual as? String)==(expected as? String),field);return}
            let a=Mirror(reflecting:actual),e=Mirror(reflecting:expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {try PearlStageChecks.require(a.displayStyle==e.displayStyle && a.children.count==e.children.count,field);if let x=a.children.first,let y=e.children.first{try all(x.value,y.value,field+".some")};return}
            try PearlStageChecks.require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count==e.children.count,field)
            for (x,y) in zip(a.children,e.children){try PearlStageChecks.require(x.label==y.label && x.label != nil,field);try all(x.value,y.value,field+"."+x.label!)}
        }
    }
    @MainActor static func main()throws {
        let drive=try JSONDecoder().decode(Drive.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let route=try NativeDownhillPracticeRoute(index:3,layout:1,direction:1)
        try require(route == .pearl && route.routeID=="ridge3" && route.title=="Pearl Viaduct" && route.stableID=="downhill/3/layout1/1","identity")
        let choice=NativeSoloChoice.downhill(try NativeSoloPassChoice(index:3,layout:1,direction:1)),backward=NativeSoloChoice.downhill(try NativeSoloPassChoice(index:3,layout:1,direction:-1))
        let build=NativeEditionBuild(version:"1.0",build:"1",canyonSource:drive.sourceRevision,citySource:drive.sourceRevision)
        let off=NativeModeSwitchOwner();var unavailable=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true)
        try require(unavailable.publish(eligible:true,owner:off),"publication ready")
        try require(unavailable.current(eligible:true,owner:off)?.offers[choice]==nil,"absent resources must not offer Pearl")
        let owner=NativeModeSwitchOwner();var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true)
        try require(pub.publish(eligible:true,owner:owner),"publication ready")
        let snap=pub.current(eligible:true,owner:owner)!
        try require(snap.offers[choice] == .restrictedPearlPractice && snap.offers[backward]==nil,"exact forward offer only")
        for (i,q) in [(0,NativeSoloLaunchSnapshot.Qualification.restrictedCanyonPractice),(1,.restrictedSaffronPractice),(2,.restrictedFoxfirePractice)]{
            let old=NativeSoloChoice.downhill(try NativeSoloPassChoice(index:i,layout:1,direction:1));try require(snap.offers[old]==q,"old route offer \(i)")
        }
        var selected:NativeDownhillPreparation?,calls=0
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{request in
            calls+=1;let effects=pub.admit(request,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let lease)=effects[0],let p=NativeDownhillPreparation(lease:lease,request:request)else{return .refused}
            selected=p;return .acceptedForPreparation
        })
        try require(gate.present()==snap,"gate must reflect publication")
        let verdict=try gate.request(choice,from:snap)
        try require(verdict == .acceptedForPreparation && selected?.route == .pearl && owner.heldLease==selected?.lease && calls==1,"exact exclusive route handoff")
        do{_=try gate.request(choice,from:snap);throw Failure(description:"stale request accepted")}catch let e as Failure{throw e}catch{}
        try require(calls==1,"stale gate re-entry")
        print("PEARL_EXISTING_MENU_OWNER_PASS exact route, old offers, missing sources, reverse, stale request")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        // Verify pre-existing practice owners remain separate and exact on the same initial input sequence.
        var c=try GroundedCanyonRide(vehicleID:31,configuration:cfg),s=try GroundedSaffronRide(vehicleID:31,configuration:cfg),f=try GroundedFoxfireRide(vehicleID:31,configuration:cfg)
        var oldRides=try [NativeDownhillPracticeRoute.canyon,.saffron,.foxfire].map{try NativeGroundedPracticeRide($0,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)}
        for (i,step) in drive.steps.prefix(120).enumerated(){
            _=c.step(step.command);_=s.step(step.command);_=f.step(step.command)
            for k in oldRides.indices{_=oldRides[k].step(step.command)}
            try require(oldRides[0].snapshot==c.snapshot && oldRides[1].snapshot==s.snapshot && oldRides[2].snapshot==f.snapshot,"prior typed isolation \(i+1)")
        }
        print("PEARL_PRIOR_THREE_TYPED_OWNERS_PASS 360 original adapter steps")
        let frameOwner=try GroundedRideFrameAdapter(vehicleID:31,configuration:cfg,foregroundGapPolicy:.discardForegroundInterval,practiceRoute:route)
        let pearlRoad=try PearlPassRoute(mode:cfg.drivetrainMode)
        let first=try PearlRuntimePacket.make(state:frameOwner.snapshot,route:pearlRoad)
        try require(first.committedTick==0 && first.routeID=="ridge3" && first.station==0,"initial actual packet")
        let epoch=frameOwner.frameLease!
        try require(frameOwner.begin(.gas,at:.init(x:100,y:100),lease:epoch) != nil,"existing gas reducer")
        try require(frameOwner.frame(at:1,lease:epoch).disposition == .baseline,"initial clock")
        for i in 1...30 {_=frameOwner.frame(at:1+Double(i)/120,lease:epoch)}
        let moving=try PearlRuntimePacket.make(state:frameOwner.snapshot,route:pearlRoad)
        try require(moving.committedTick>0 && moving.station>0 && moving.world.x==frameOwner.snapshot.pose.x && moving.world.y==frameOwner.snapshot.pose.y && moving.world.z==frameOwner.snapshot.pose.z,"actual touch to current packet")
        frameOwner.pause();let paused=frameOwner.snapshot
        try require(frameOwner.frame(at:12,lease:epoch).disposition == .ignored && frameOwner.snapshot==paused,"paused callback cannot advance")
        try require(frameOwner.resume() && frameOwner.frameLease != epoch,"new active lease")
        try require(frameOwner.frame(at:13,lease:epoch).disposition == .ignored,"stale frame refused")
        let earlier=try GroundedRideFrameAdapter(vehicleID:31,configuration:cfg)
        do{_=try PearlRuntimePacket.make(state:earlier.snapshot,route:pearlRoad);throw Failure(description:"Canyon frame accepted by Pearl")}catch let e as Failure{throw e}catch{}
        print("PEARL_EXISTING_INPUT_FRAME_PACKET_PASS tick=\(moving.committedTick) station=\(moving.station) old lease and wrong route refused")
        var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var direct=try GroundedPearlRide(vehicleID:31,configuration:cfg),previous=0.0
        let road=try NativeGroundedRoad(route,configuration:cfg,referenceTrig:.platform)
        try require(road.selection == .pearl && ride.vehicleID==31 && ride.snapshot==direct.snapshot,"one exact typed owner at initial grid")
        var original=OriginalCompare()
        for (i,step) in drive.steps.enumerated(){
            let receipt=ride.step(step.command),exact=direct.step(step.command)
            try require(receipt.disposition==exact.disposition && receipt.disposition == .advanced && receipt.committedTick==i+1 && !receipt.scoringAvailable && ride.snapshot==direct.snapshot,"stage typed physics at \(i+1)")
            let p=ride.snapshot.ground.motion,w=try road.point(at:p.s,lateral:p.x)
            try require(abs(p.s-step.expected.ground.motion.s)<1e-6 && abs(w.x-step.world.x)<1e-6 && abs(w.y-step.world.y)<1e-6 && abs(w.z-step.world.z)<1e-6,"original grounded position \(i+1)")
            try original.all(ride.snapshot.ground,step.expected.ground,"tick \(i+1).ground");try original.all(ride.snapshot.history,step.expected.history,"tick \(i+1).history")
            try require(ride.snapshot.crest==nil && step.expected.crest?.airborne==false && step.expected.crest?.airY==0,"grounded-only crest semantics")
            previous=p.s
        }
        try require(previous>=2500,"real original grounded end")
        print("PEARL_TYPED_STAGE_FULL_DRIVE_PASS ticks=\(drive.steps.count) station=\(previous) noFlightAuthority=true noScoring=true originalNumeric=\(original.numeric) max=\(original.maxAbsolute)")
    }
}
