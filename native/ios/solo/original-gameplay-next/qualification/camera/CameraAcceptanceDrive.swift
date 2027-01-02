import Foundation

/// Shared real source driver. Selected frames are reached only through the
/// actualSettings/menu/NativeDownhillPreparation and existing leased source
/// stage. Never create a pose or an incomplete render packet from a tape.
@MainActor enum CameraAcceptanceDrive {
    struct Fault:Error{let detail:String}
    struct Scenario {
        let route:NativeDownhillPracticeRoute,edge:Bool,camera:NativeOriginalDrivingCamera,reduced:Bool
        var routeKey:String{route.routeID+(edge ? "-edge":"-normal")}
        var modeKey:String{camera.rawValue+(reduced ? "-reduced":"-normal")}
        var id:String{routeKey+"/"+modeKey}
        var stock:Bool{camera == .chase}
        static var stocks:[Self]{
            [.init(route:.canyon,edge:false,camera:.chase,reduced:false),.init(route:.saffron,edge:false,camera:.chase,reduced:false),
             .init(route:.foxfire,edge:false,camera:.chase,reduced:false),.init(route:.saffron,edge:true,camera:.chase,reduced:false)]
        }
        static var alternates:[Self] {
            let modes:[NativeOriginalDrivingCamera]=[.teleChase,.driftPivot,.velocitySling]
            return [NativeDownhillPracticeRoute.saffron,.foxfire].flatMap{r in
                modes.map{.init(route:r,edge:false,camera:$0,reduced:false)}
            } + [false,true].flatMap{reduced in modes.map{.init(route:.saffron,edge:true,camera:$0,reduced:reduced)}}
        }
        func draws(_ label:String)->Bool { stock || !edge || label.hasPrefix(modeKey+"-") }
    }
    struct CameraSample:Codable,Equatable {
        let id:String,reduced:Bool,sourceDt:Double,reset:Bool,active:Bool
        let localEye,localAim,eye,aim:[Double]?
        let fov,heading,lean,turn,rush:Double?
        init(id:String,reduced:Bool,proposal:NativeOriginalDownhillCameraOwner.Proposal){
            self.id=id;self.reduced=reduced;sourceDt=proposal.sourceDt;reset=proposal.reset
            let p=proposal.pose;active=p != nil
            func a(_ v:SIMD3<Double>)->[Double]{[v.x,v.y,v.z]}
            localEye=p.map{a($0.localEye)};localAim=p.map{a($0.localAim)};eye=p.map{a($0.eye)};aim=p.map{a($0.aim)}
            fov=p?.fov;heading=p?.heading;lean=p?.lean;turn=p?.turn;rush=p?.rush
        }
    }
    struct Capture:Codable,Equatable {
        let routeKey,label,routeID,phase:String
        let tick:Int
        let drawTime:Double,pose:[Double],renderWorld:[Double],offset:[Double],airborne:Bool
        let actualRide:GroundedRideSnapshot
        let saffron:SaffronRuntimePacket?,foxfire:FoxfireRuntimePacket?
        let cameras:[CameraSample]
        var key:String{routeKey+"/"+label}
    }
    struct Observation {
        let scenario:Scenario,state:GroundedRideFrameState,renderWorld:SIMD3<Double>,offset:SIMD3<Double>,drawTime:Double
        let saffron:SaffronRuntimePacket?,foxfire:FoxfireRuntimePacket?
        let cameras:[CameraSample],expected:NativeOriginalDownhillCameraOwner.Pose?
        let labels:[String]
        func capture(_ label:String)->Capture{
            let p=state.pose,q=state.ride.ground.motion
            func a(_ v:SIMD3<Double>)->[Double]{[v.x,v.y,v.z]}
            return .init(routeKey:scenario.routeKey,label:label,routeID:scenario.route.routeID,phase:String(describing:state.phase),
                tick:state.ride.history.ticks,drawTime:drawTime,pose:[p.t,p.s,p.lateral,p.x,p.y,p.z,p.yaw,p.speed,p.roadHeading,p.roadGrade,p.relativeRoll,p.relativePitch,p.groundY,p.airY,p.airPitch,p.rigidRoll,q.v,q.vx,q.yaw,q.slip],renderWorld:a(renderWorld),offset:a(offset),airborne:p.airborne,actualRide:state.ride,saffron:saffron,foxfire:foxfire,cameras:cameras)
        }
    }
    struct Summary:Codable {let scenario:String;let ticks,observations,sourcePackets,sourceFallbacks:Int;let station:Double;let selectedLabels:[String]}
    struct Observer {
        let observe:(Observation)throws->Void
        let finish:()throws->Void
    }
    static let width=448,height=207,aspect=Double(width)/Double(height)
    static var checks=0
    static func require(_ yes:Bool,_ what:String)throws{checks+=1;guard yes else{throw Fault(detail:what)}}
    static func run(_ scenario:Scenario,makeObserver:(ZxcSportTouchBinding,RealCameraEntry.Result)throws->Observer)throws->Summary {
        let user=try RealCameraEntry.run(route:scenario.route,selection:scenario.camera,reduced:scenario.reduced)
        try require(user.route==scenario.route && user.prefs.downhillCamera.qualified(for:user.route)==scenario.camera,"actual persisted camera + exact menu route")
        let config=try GroundedZxcSportLab.configuration()
        guard let profile=NativeDrivingHUDScale(user.prefs).thumbPreferences else{throw Fault(detail:"actual applied Thumb config")}
        let b=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:user.route != .canyon,foregroundGapPolicy:.discardForegroundInterval,practiceRoute:user.route)
        let handlers=b.attachForHostTest(thumbPreferences:profile)!
        let v=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377)
        guard let hud=NativeOriginalStageHUDGeometry.make(safe:safe,map:false,recover:false,viewport:v,thumbPreferences:profile)else{throw Fault(detail:"actual layout")}
        try require(b.certifyLayoutForHostTest(viewport:v,safe:safe,occupied:[hud.banner,hud.status,hud.tools,hud.speed],heading:nil,thumbPreferences:profile),"actual layout owner")
        b.foregrounded();b.focusGained()
        try require(b.frameLease==nil,"no inferred drive")
        let observer=try makeObserver(b,user),assets=try NativeGroundedRoad(user.route,configuration:config,referenceTrig:.platform)
        let choices:[NativeOriginalDrivingCamera]=[.teleChase,.driftPivot,.velocitySling]
        // All six actual source rigs run at the prior verified presentation
        // cadence. Edge driver timing depends on the first *real* refusal
        // across these rigs, not an injected edge pose or arbitrary clock.
        var probes:[NativeOriginalDownhillCameraOwner]=try user.route == .canyon ? []:(choices+choices).enumerated().map{
            try .init(selection:$0.element,route:user.route,reduced:$0.offset>=choices.count)
        }
        var observations=0,sourcePackets=0,fallbacks=0,labels:[String]=[],lastDraw=1.0
        var refused=Set<String>(),recovered=Set<String>()
        func observe(_ state:GroundedRideFrameState,_ now:Double,_ normalLabels:[String],edgeEvents:Bool)throws {
            let p=state.pose,offset:SIMD3<Double>,saffron:SaffronRuntimePacket?,foxfire:FoxfireRuntimePacket?
            switch assets {
            case .canyon:
                let d=try CanyonPeriodicRenderDomain.make(station:p.s);offset=d.cycle>0 ? d.offset:.zero;saffron=nil;foxfire=nil
            case .saffron(let route):
                offset=try SaffronRenderDomain.offset(station:p.s,route:route);saffron=try .make(state:state,route:route);foxfire=nil;sourcePackets+=1
            case .foxfire(let route):
                offset=try FoxfireRenderDomain.offset(station:p.s,route:route);foxfire=try .make(state:state,route:route);saffron=nil;sourcePackets+=1
            }
            let renderWorld=SIMD3(p.x,p.y,p.z)-offset
            var events=normalLabels,readings:[CameraSample]=[],pending:[NativeOriginalDownhillCameraOwner.Proposal]=[]
            var expected:NativeOriginalDownhillCameraOwner.Pose?
            for rig in probes {
                let mode=rig.selection.rawValue+(rig.reduced ? "-reduced":"-normal")
                let proposal=try rig.prepare(state,renderWorld:renderWorld,aspect:aspect,drawTime:now)
                pending.append(proposal);readings.append(.init(id:mode,reduced:rig.reduced,proposal:proposal))
                if mode==scenario.modeKey{expected=proposal.pose}
                if proposal.pose==nil {
                    fallbacks+=1
                    if edgeEvents,refused.insert(mode).inserted{events.append(mode+"-refused")}
                }else if edgeEvents,refused.contains(mode),recovered.insert(mode).inserted{events.append(mode+"-recovered")}
            }
            let before=b.snapshot;try require(before==state,"actual current Stage snapshot")
            try observer.observe(.init(scenario:scenario,state:state,renderWorld:renderWorld,offset:offset,drawTime:now,
                                       saffron:saffron,foxfire:foxfire,cameras:readings,expected:expected,labels:events))
            try require(b.snapshot==before,"camera capture does not mutate actual native physics")
            for i in probes.indices{try probes[i].commit(pending[i])}
            observations+=1;labels.append(contentsOf:events);lastDraw=now
        }
        try observe(b.snapshot,1,scenario.edge ? []:["grid"],edgeEvents:false)
        try require(b.resume(),"actual explicit source resume")
        let lease=b.frameLease!
        var dispatch=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:handlers)
        let start=NativeOriginalThumbStart(point:.init(x:500,y:220),fixedPad:nil,burn:false)
        try require(dispatch.begin(1,control:nil,point:start.point,thumb:start),"actual source input receipt")
        var reference=NativeOriginalThumbGesture(preferences:profile,cityDrift:false,start:start)!
        var direct=try NativeGroundedPracticeRide(user.route,vehicleID:31,configuration:config,allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:user.route != .canyon,referenceTrig:.platform)
        try require(b.frame(at:1,lease:lease).disposition == .baseline,"real first baseline")
        var commits=0,prior=1.0,counter=false,firstRefusal:Int?
        let goal=scenario.edge ? 3000:user.route == .canyon ? 4000:6000
        for i in 1...goal {
            let before=b.snapshot.ride.ground.motion,target=15.0,pedal=max(-0.4,min(1,0.12+0.4*(target-before.v)))
            let rawY=pedal==0 ? 0:(pedal<0 ? -1.0:1.0)*(0.084+abs(pedal)*(1-0.084)),rawX:Double
            if scenario.edge {
                if before.x>4.5{counter=true}
                if fallbacks>0 && firstRefusal==nil{firstRefusal=i}
                rawX=i<100 ? 0:!counter ? 0.85:firstRefusal.map{i-$0>120}==true ? 0:-0.95
            }else{rawX=i<100 ? 0:i<240 ? 0.19:i<380 ? -0.19:user.route == .canyon || i<1700 ? 0:i<1830 ? 0.4:i<2000 ? -0.4:0}
            let point=NativeInputPoint(x:start.point.x+rawX*reference.rangeX,y:start.point.y-rawY*reference.rangeY)
            dispatch.move(1,point:point,over:nil);reference.move(point)
            let time=1+Double(i)/120,elapsed=time-prior;prior=time
            let f=b.frame(at:time,lease:lease)
            if let actual=f.command {
                try require(reference.sample(.init(speed:before.v,slip:before.slip,dt:elapsed)),"actual prior source input")
                let p=reference.pedal
                let expected=NativeArrowCommand(steer:reference.filtered,throttle:max(0,p),brake:max(0,-p),handbrake:reference.handbrake,nitro:false)
                try require(actual==expected,"same genuine leased input")
                for _ in 0..<f.attemptedTicks{_=direct.step(.init(steer:actual.steer,throttle:actual.throttle,brake:actual.brake,handbrake:actual.handbrake,nitro:actual.nitro))}
            }
            try require(f.state.ride==direct.snapshot && f.state.phase == .driving && f.committedTicks==1,"actual exact current source route tick \(i)")
            commits+=f.committedTicks
            let draw=scenario.edge ? i%2==0:i<2600 ? i%4==0:i%2==0
            if draw && !(i>3200 && i<3240) {
                let tags = !scenario.edge && [440,1840,goal].contains(i) ? ["tick-"+String(i)]:[]
                try observe(f.state,time,tags,edgeEvents:scenario.edge)
            }
            if scenario.edge && firstRefusal.map({i-$0>420})==true{break}
        }
        let last=b.snapshot
        if scenario.edge {try require(commits==754 && refused.count==6 && recovered.count==6 && fallbacks==371,"exact real six clearance refusal/recovery paths")}
        else{try require(commits==goal && fallbacks==0 && labels==["grid","tick-440","tick-1840","tick-"+String(goal)],"exact real normal route capture selection")}
        b.pause();dispatch.end(1,terminal:.cancelled,point:start.point)
        try observe(b.snapshot,max(prior,lastDraw)+1,[],edgeEvents:false)
        try b.reset();let grid=b.snapshot
        try require(grid.ride.history.ticks==0 && b.frameLease==nil,"actual explicit reset, no automatic driving")
        try observe(grid,max(prior,lastDraw)+1,[],edgeEvents:false)
        b.leave();try require(b.snapshot.phase == .inactive && b.frameLease==nil,"actual binding retirement");try observer.finish()
        return .init(scenario:scenario.id,ticks:commits,observations:observations,sourcePackets:sourcePackets,sourceFallbacks:fallbacks,station:last.pose.s,selectedLabels:labels)
    }
}
