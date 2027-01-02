import Foundation

/// Actual existing menu gate, exclusive family owner and typed practice adapter.
/// No UIKit/Metal/drawable claim from this host test.
@main enum VioletStageChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    struct Step:Decodable {let command:PassAssistCommand,expected:GroundedRideSnapshot,world:VioletRoadPoint}
    struct Drive:Decodable {let steps:[Step],sourceRevision:String}
    static func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(description:what)}}
    @MainActor static func main()throws {
        let drive=try JSONDecoder().decode(Drive.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let route=try NativeDownhillPracticeRoute(index:4,layout:1,direction:1)
        try require(route == .violet && route.routeID=="ridge4" && route.title=="Violet Fang" && route.stableID=="downhill/4/layout1/1","identity")
        let choice=NativeSoloChoice.downhill(try NativeSoloPassChoice(index:4,layout:1,direction:1)),backward=NativeSoloChoice.downhill(try NativeSoloPassChoice(index:4,layout:1,direction:-1))
        let build=NativeEditionBuild(version:"1.0",build:"1",canyonSource:drive.sourceRevision,citySource:drive.sourceRevision)
        let off=NativeModeSwitchOwner();var unavailable=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true)
        try require(unavailable.publish(eligible:true,owner:off),"publication ready")
        try require(unavailable.current(eligible:true,owner:off)?.offers[choice]==nil,"absent resources must not offer Violet")
        let owner=NativeModeSwitchOwner();var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true)
        try require(pub.publish(eligible:true,owner:owner),"publication ready")
        let snap=pub.current(eligible:true,owner:owner)!
        try require(snap.offers[choice] == .restrictedVioletPractice && snap.offers[backward]==nil,"exact forward offer only")
        for (i,q) in [(0,NativeSoloLaunchSnapshot.Qualification.restrictedCanyonPractice),(1,.restrictedSaffronPractice),(2,.restrictedFoxfirePractice),(3,.restrictedPearlPractice)]{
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
        try require(verdict == .acceptedForPreparation && selected?.route == .violet && owner.heldLease==selected?.lease && calls==1,"exact exclusive route handoff")
        do{_=try gate.request(choice,from:snap);throw Failure(description:"stale request accepted")}catch let e as Failure{throw e}catch{}
        try require(calls==1,"stale gate re-entry")
        print("VIOLET_EXISTING_MENU_OWNER_PASS exact route, old offers, missing sources, reverse, stale request")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        // Verify pre-existing practice owners remain separate and exact on the same initial input sequence.
        var c=try GroundedCanyonRide(vehicleID:31,configuration:cfg),s=try GroundedSaffronRide(vehicleID:31,configuration:cfg),f=try GroundedFoxfireRide(vehicleID:31,configuration:cfg),p=try GroundedPearlRide(vehicleID:31,configuration:cfg)
        var oldRides=try [NativeDownhillPracticeRoute.canyon,.saffron,.foxfire,.pearl].map{try NativeGroundedPracticeRide($0,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)}
        for (i,step) in drive.steps.prefix(120).enumerated(){
            _=c.step(step.command);_=s.step(step.command);_=f.step(step.command);_=p.step(step.command)
            for k in oldRides.indices{_=oldRides[k].step(step.command)}
            try require(oldRides[0].snapshot==c.snapshot && oldRides[1].snapshot==s.snapshot && oldRides[2].snapshot==f.snapshot && oldRides[3].snapshot==p.snapshot,"prior typed isolation \(i+1)")
        }
        print("VIOLET_PRIOR_FOUR_TYPED_OWNERS_PASS 480 original adapter steps")
        let frameOwner=try GroundedRideFrameAdapter(vehicleID:31,configuration:cfg,foregroundGapPolicy:.discardForegroundInterval,practiceRoute:route)
        let violetRoad=try VioletPassRoute(mode:cfg.drivetrainMode)
        let first=try VioletRuntimePacket.make(state:frameOwner.snapshot,route:violetRoad)
        try require(first.committedTick==0 && first.routeID=="ridge4" && first.station==0,"initial actual packet")
        let epoch=frameOwner.frameLease!
        try require(frameOwner.begin(.gas,at:.init(x:100,y:100),lease:epoch) != nil,"existing gas reducer")
        try require(frameOwner.frame(at:1,lease:epoch).disposition == .baseline,"initial clock")
        for i in 1...30 {_=frameOwner.frame(at:1+Double(i)/120,lease:epoch)}
        let moving=try VioletRuntimePacket.make(state:frameOwner.snapshot,route:violetRoad)
        try require(moving.committedTick>0 && moving.station>0 && moving.world.x==frameOwner.snapshot.pose.x && moving.world.y==frameOwner.snapshot.pose.y && moving.world.z==frameOwner.snapshot.pose.z,"actual touch to current packet")
        frameOwner.pause();let paused=frameOwner.snapshot
        try require(frameOwner.frame(at:12,lease:epoch).disposition == .ignored && frameOwner.snapshot==paused,"paused callback cannot advance")
        try require(frameOwner.resume() && frameOwner.frameLease != epoch,"new active lease")
        try require(frameOwner.frame(at:13,lease:epoch).disposition == .ignored,"stale frame refused")
        let earlier=try GroundedRideFrameAdapter(vehicleID:31,configuration:cfg,practiceRoute:.pearl)
        do{_=try VioletRuntimePacket.make(state:earlier.snapshot,route:violetRoad);throw Failure(description:"Pearl frame accepted by Violet")}catch let e as Failure{throw e}catch{}
        print("VIOLET_EXISTING_INPUT_FRAME_PACKET_PASS tick=\(moving.committedTick) station=\(moving.station) old lease and wrong route refused")
        var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var direct=try GroundedVioletRide(vehicleID:31,configuration:cfg),previous=0.0
        let road=try NativeGroundedRoad(route,configuration:cfg,referenceTrig:.platform)
        try require(road.selection == .violet && ride.vehicleID==31 && ride.snapshot==direct.snapshot,"one exact typed owner at initial grid")
        for (i,step) in drive.steps.enumerated(){
            let receipt=ride.step(step.command),exact=direct.step(step.command)
            try require(receipt.disposition==exact.disposition && receipt.disposition == .advanced && receipt.committedTick==i+1 && !receipt.scoringAvailable && ride.snapshot==direct.snapshot,"stage typed physics at \(i+1)")
            let p=ride.snapshot.ground.motion,w=try road.point(at:p.s,lateral:p.x)
            try require(abs(p.s-step.expected.ground.motion.s)<1e-6 && abs(w.x-step.world.x)<1e-6 && abs(w.y-step.world.y)<1e-6 && abs(w.z-step.world.z)<1e-6,"original grounded position \(i+1)")
            previous=p.s
        }
        try require(previous>=2500,"real original grounded end")
        print("VIOLET_TYPED_STAGE_FULL_DRIVE_PASS ticks=\(drive.steps.count) station=\(previous) noFlightAuthority=true noScoring=true")
    }
}
