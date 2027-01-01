import Foundation

/// The offscreen acceptance uses the same actual native menu, family lease,
/// non-UIKit binding seam and touch reducer as production. Only the test
/// driver is authored here. No pose injection, solver surrogate or real UI.
@MainActor protocol DownhillAcceptanceRenderer:AnyObject {
    func capture(_ label:String) throws
    func retireAfterActualLeave() throws
}

@MainActor enum CombinedRouteDrive {
    struct Failure:Error {let message:String}
    struct DriveReceipt:Codable {let routeID:String;let replay:Bool;let ticks:Int;let station,maxSpeed,meanSpeed:Double;let nitroTicks,takeoffs,landings,rolledTicks:Int;let captures:[String]}
    struct FrameWitness:Codable {let routeID:String;let replay:Bool;let label:String;let tick:Int;let airborne:Bool;let values:[Double]
@MainActor
        init(binding:ZxcSportTouchBinding,replay:Bool,label:String){let state=binding.snapshot,p=state.pose;routeID=binding.practiceRoute.routeID;self.replay=replay;self.label=label;tick=state.ride.history.ticks;airborne=p.airborne;values=[p.s,p.speed,p.lateral,p.x,p.y,p.z,p.yaw,p.roadHeading,p.roadGrade,p.relativeRoll,p.relativePitch,p.airY,p.airPitch,p.rigidRoll,p.t,state.ride.ground.assists.brake,state.ride.ground.assists.wheelAngle]}
        var key:String {routeID+(replay ? "-replay":"")+"/"+label}
    }
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure(message:message)}}
    static let pad=NativeInputPoint(x:120,y:120),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),title=CGRect(x:56,y:8,width:214,height:46)
    static let chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
    static func clamp(_ n:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,n))}
    static func curvature(_ r:NativeGroundedRoad,_ s:Double)throws->Double {
        switch r{case .canyon(let x):return try x.curvature(at:s)
        case .saffron(let x):return try x.curvature(at:s)
        case .foxfire(let x):return try x.curvature(at:s)}
    }
    static func run(build:NativeEditionBuild,saffronReady:Bool,foxfireReady:Bool,baselineOnly:Bool=false,makeRenderer:(ZxcSportTouchBinding,NativeDownhillPracticeRoute,Bool)throws->DownhillAcceptanceRenderer,record:(DriveReceipt)throws->Void)throws {
        try require(saffronReady && foxfireReady,"actual three route resource capability")
        let owner=NativeModeSwitchOwner(),cfg=try GroundedZxcSportLab.configuration()
        let choices=try (0...2).map{try NativeSoloLaunchCatalog.lookup(stableID:"downhill/\($0)/layout1/1")}
        var absent=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true)
        try require(absent.publish(eligible:true,owner:owner),"missing route menu publish")
        try require(OriginalNativeMenuPolicy.admittedPasses(absent.current(eligible:true,owner:owner),.downhill).map(\.index)==[0,1],"missing Foxfire stays unoffered")
        var publication=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:saffronReady,foxfireResourcesReady:foxfireReady)
        var admitted:NativeDownhillPreparation?
        let gate=NativeSoloLaunchGate(owner:publication.ownerID,currentSnapshot:{publication.current(eligible:true,owner:owner)},admit:{request in
            let effects=publication.admit(request,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let l)=effects[0],let exact=NativeDownhillPreparation(lease:l,request:request)else{return .refused}
            admitted=exact;return .acceptedForPreparation
        })
        var leases:[NativeEditionLease]=[],snapshots:[NativeSoloLaunchSnapshot]=[]
        let routeOrder:[NativeDownhillPracticeRoute]=baselineOnly ? [.canyon]:[.canyon,.saffron,.foxfire,.canyon]
        for (i,selection) in routeOrder.enumerated(){
            let repeatCanyon=i==3
            try require(publication.publish(eligible:true,owner:owner),"actual menu publication")
            guard let showing=gate.present()else{throw Failure(message:"menu presentation")}
            try require(OriginalNativeMenuPolicy.admittedPasses(showing,.downhill).map(\.index)==[0,1,2],"three actual options")
            try require(OriginalNativeMenuPolicy.admittedPasses(showing,.uphill).isEmpty,"no unsupported uphill")
            admitted=nil
            try require(try gate.request(choices[selection.index],from:showing) == .acceptedForPreparation,"actual offer intent")
            guard let exact=admitted else{throw Failure(message:"actual route lease")}
            try require(exact.route==selection && owner.heldLease==exact.lease && owner.permitsPreparation(exact.lease),"one exact family lease")
            let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:selection != .canyon,foregroundGapPolicy:.discardForegroundInterval,practiceRoute:selection)
            // Actual renderer setup must succeed before the mode install seam.
            var renderer:DownhillAcceptanceRenderer?=try makeRenderer(binding,exact.route,repeatCanyon)
            guard let handlers=binding.attachForHostTest()else{throw Failure(message:"real host binding attachment")}
            binding.foregrounded();binding.focusGained()
            try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"source control safe layout")
            try require(binding.frameLease==nil && binding.resume(),"explicit resume on real binding")
            try require(owner.prepared(exact.lease,result:.installed).isEmpty && owner.acceptsInteraction(exact.lease),"mode install host seam")
            guard let lease=binding.frameLease else{throw Failure(message:"exact touch lease")}
            let r=try NativeGroundedRoad(exact.route,configuration:cfg,referenceTrig:.platform),profile=PassAssistData.profiles[31]
            let full=selection != .canyon,canyonPeriodic=selection == .canyon && !baselineOnly && !repeatCanyon
            let goal=full ? 2500.0:(canyonPeriodic ? 7201.0:2399.80)
            handlers.newPrimary(lease)
            guard let gas=handlers.begin(.gas,pad,lease),let brake=handlers.begin(.brake,pad,lease)else{throw Failure(message:"actual analog touch receipts")}
            handlers.move(brake,.init(x:120,y:60),nil,lease)
            _=binding.frame(at:0,lease:lease)
            var hand:NativeTouchReceipt?,lastTurn:NativeArrowControl?,nitro:NativeTouchReceipt?,pulse=0.0
            var ticks=0,maxSpeed=0.0,sum=0.0,nitroTicks=0,takeoffs=0,landings=0,rolledTicks=0,wasAir=false
            var captures:[String]=[],thresholds=[500.0,1000,1700],afterSeam=false,firstRolled=false,canyonEnd=false,canyonCycle=0
            func capture(_ label:String)throws{try renderer!.capture(label);captures.append(label)}
            if full{thresholds += [2399.80,2500.0]};if canyonPeriodic{thresholds += [2500.0,4900.0,7201.0]}
            for n in 1...65000 {
                let state=binding.snapshot,p=state.ride.ground.motion,s=p.s,v=max(0,p.v),speed=max(9,v)
                let c=try curvature(r,s+5),ahead=max(abs(c),abs(try curvature(r,s+15)),abs(try curvature(r,s+30)))
                // Same proven full-drive test policy as stored source lanes.
                let rate=(c*speed*speed-1.6*p.x-2.85*p.vx)/speed
                let angle=rate*(profile.wheelbase/speed+0.067)+0.115*(rate-p.yawRate)-0.16*p.slip
                let rack=profile.lock*0.86*(1-0.91*speed*speed/(135+speed*speed))
                pulse += s<87 ? 0:clamp(angle/rack,-1,1)
                let want:NativeArrowControl?
                if pulse>=0.5{want = .right;pulse-=1}else if pulse<=(-0.5){want = .left;pulse+=1}else{want=nil}
                if want != lastTurn {if let hand{handlers.end(hand,.ended,nil,lease)};hand=want.flatMap{handlers.begin($0,pad,lease)};lastTurn=want}
                let target=full ? 45:min(30,sqrt(7.5/max(0.010,ahead)))
                let t=full ? 1:clamp(0.12+0.4*(target-v),0,1),b=full ? 0:clamp(0.3*(v-target-0.5),0,0.65)
                let boostWanted=(s<87 && n<430) || (s>100 && ahead<0.008 && v<target-3 && state.ride.ground.assists.tank>0.15 && n%240<65)
                if boostWanted && b==0 && nitro==nil{nitro=handlers.begin(.nitro,pad,lease)}
                if (!boostWanted || b>0),let q=nitro{handlers.end(q,.ended,nil,lease);nitro=nil}
                handlers.move(gas,.init(x:120,y:60+60*t),nil,lease);handlers.move(brake,.init(x:120,y:60+60*b),nil,lease)
                let frame=binding.frame(at:Double(n)/120,lease:lease),pose=frame.state.pose
                try require(frame.committedTicks==1 && frame.state.phase == .driving && pose.practiceRoute==selection && frame.command != nil,"actual source terminal/clock route \(selection.routeID) tick \(n) s \(pose.s) \(String(describing:frame.state.terminal))")
                ticks+=1;sum+=pose.speed;maxSpeed=max(maxSpeed,pose.speed);if frame.command!.nitro{nitroTicks+=1}
                if n==1 || n==443{try capture("tick-\(n)")}
                if pose.airborne && !wasAir{takeoffs+=1;if takeoffs==1 && !repeatCanyon{try capture("first-flight")}}
                if !pose.airborne && wasAir{landings+=1;if landings==1 && !repeatCanyon{try capture("first-landing")}}
                wasAir=pose.airborne
                if abs(pose.rigidRoll)>0 {rolledTicks+=1;if !firstRolled && !repeatCanyon{firstRolled=true;try capture("first-roll")}}
                if !repeatCanyon,let q=thresholds.first,pose.s>=q {try capture("station-\(Int(q.rounded()))");thresholds.removeFirst()}
                if !full && !repeatCanyon && !canyonEnd && n==12758 && pose.s>=2399.50 && pose.s<=2400 {canyonEnd=true;try capture("last-valid-authored-end")}
                if canyonPeriodic {
                    #if HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER
                    let domain=try CanyonPeriodicRenderDomain.make(station:pose.s)
                    if domain.cycle>canyonCycle {try require(domain.cycle==canyonCycle+1,"actual consecutive source seam");canyonCycle=domain.cycle;try capture("canyon-seam-\(canyonCycle)")}
                    #else
                    throw Failure(message:"periodic test flag absent")
                    #endif
                }
                if full && !afterSeam && pose.s>=2401{afterSeam=true;try capture("actual-seam")}
                if repeatCanyon && n==443{break}
                if !repeatCanyon && pose.s>=goal{break}
            }
            let station=binding.snapshot.pose.s
            if repeatCanyon {try require(ticks==443,"Canyon old-domain replay")}
            else {try require(station>=goal && ticks>1000 && maxSpeed>20 && nitroTicks>0,"complete authentic route drive \(selection.routeID) \(station)");if !full {if canyonPeriodic{try require(canyonEnd && ticks==38053 && station>=7201 && canyonCycle==3,"true Canyon three seams and old endpoint") }else{try require(canyonEnd && ticks==12759 && station>2400,"real Canyon last valid render station and separate physical crossing")}};if full {try require(afterSeam && takeoffs>=1 && landings>=1 && rolledTicks>0 && maxSpeed>40,"actual high-speed/flight/roll/seam")}}
            try record(.init(routeID:selection.routeID,replay:repeatCanyon,ticks:ticks,station:station,maxSpeed:maxSpeed,meanSpeed:sum/Double(ticks),nitroTicks:nitroTicks,takeoffs:takeoffs,landings:landings,rolledTicks:rolledTicks,captures:captures))
            // Actual same-route restart and stale frame/receipt refusal before
            // final lower-level leave. Not another route or relocated car.
            binding.pause();try binding.reset();try require(binding.snapshot.pose.practiceRoute==selection && binding.snapshot.ride.history.ticks==0,"actual same-route reset")
            let resetState=binding.snapshot
            handlers.move(gas,pad,nil,lease);_=binding.frame(at:Double(ticks+1)/120,lease:lease)
            try require(binding.snapshot==resetState,"old callback after reset")
            binding.leave();try require(binding.snapshot.phase == .inactive && binding.frameLease==nil,"actual binding retirement")
            let effects=owner.returnToMenu(exact.lease)
            guard effects.count==1,case .retire(let ticket,false)=effects[0]else{throw Failure(message:"actual mode retirement")}
            try renderer!.retireAfterActualLeave();weak var retiredRenderer=renderer;renderer=nil
            try require(retiredRenderer==nil,"actual acceptance renderer released")
            // UI installation and callback detach are the explicit host
            // seam. Actual command completion is checked by renderer before
            // this call; all allocated acceptance owner objects released.
            let actualHostDrain=NativeEditionDrainEvidence(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
            try require(owner.retired(ticket,result:.drained(actualHostDrain)) == [.showMenu] && owner.heldLease==nil,"actual mode lease return")
            leases.append(exact.lease);snapshots.append(showing);gate.invalidatePresentation()
        }
        if baselineOnly{try require(leases.count==1 && owner.heldLease==nil,"actual old Canyon baseline lease returned");print("ACTUAL_OLD_CANYON_BASELINE_NATIVE_LEASE_PASS");return}
        try require(Set(leases).count==4 && snapshots[0].scope != snapshots[3].scope,"never reuse route lease ABA")
        try require(publication.publish(eligible:true,owner:owner),"fresh actual menu")
        guard let fresh=gate.present()else{throw Failure(message:"fresh scope")}
        do{_=try gate.request(choices[0],from:snapshots[0]);throw Failure(message:"old menu accepted")}catch NativeSoloLaunchFault.staleOwner{}
        do{_=try NativeSoloLaunchSnapshot(scope:fresh.scope,sourceRevision:fresh.sourceRevision,driver:fresh.driver,offers:[choices[2]:.restrictedSaffronPractice]);throw Failure(message:"alias accepted")}catch NativeSoloLaunchFault.invalidSnapshot{}
        try require(NativeSoloLaunchSource.routes.count==17 && NativeSoloLaunchCatalog.passes.count==34,"original stable catalogue")
        print("ACTUAL_THREE_DOWNHILL_NATIVE_MENU_LEASES_PASS leases=4 originalStableRoutes=17 directedChoices=34 hostAttachment=true actualUIKit=false")
    }
}
