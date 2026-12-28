import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Setup:Decodable{
    let sourceRevision,ruleset,name:String,vehicleID:Int
    let mass,track,cgHeight,stiffness,damping,inertia,brakeBias,balance,diff,grip,rearDriveGrip,launchBite,wheelbase,frontWeight,radius,driveFront:Double
    let splitDrift,driftPack:Bool
}
private struct Floor:Decodable{
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport{
        let k:CitySupportKind
        switch kind{case "terrain":k = .terrain;case "pool":k = .pool(id!);case "solid":k = .solid(id!);case "mouthRail":k = .mouthRail(id!);default:preconditionFailure("bad floor oracle")}
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct Free:Decodable{let frame:PassMotionState,x,z,s,mx,mz,azimuth:Double}
private struct Row:Decodable{
    let raw:PassAssistCommand?,world:CityMotionPose?,prior:Floor?,controlsInput:CityControlsInput?,controlsBefore:CityControlsState?
    let priorState:CityTyreState,tyreInput:CityTyreInput,load:PassSuspensionState,forces:PassTireForces,motion:PassMotionAfterForces,after:CityTyreState,burn:Double,free:Free?
}
private struct Trace:Decodable{let name,kind:String,seams:Int,rows:[Row]}
private struct Oracle:Decodable{let setup:Setup,gains:[Double],traces:[Trace]}
private struct ErrorCounts{
    var load=0.0,forces=0.0,memory=0.0,suspend=0.0,motion=0.0,world=0.0,comparisons=0,exact=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,stage:WritableKeyPath<ErrorCounts,Double>)throws{
        try require(got.count==want.count,label+" size")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e)")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1;if a==b{exact+=1}
        }
    }
    mutating func spring(_ p:PassSuspensionState,_ q:PassSuspensionState,_ label:String,stage:WritableKeyPath<ErrorCounts,Double>)throws{
        func values(_ p:PassSuspensionState)->[Double]{[p.roll,p.rollRate,p.pitch,p.pitchRate,p.tumbleRoll,p.tumblePitch,p.airPitch,p.deflection,p.heaveRate,p.touchSpeed,p.airTime,p.flightAngle,p.flightRate,p.bankRate,p.endRate,p.wheelImpulse,p.preLanding,p.landing,p.gradeForce,p.support,p.frontLoad,p.rearLoad,p.transfer]}
        try numbers(values(p),values(q),label,stage:stage)
    }
    mutating func tyres(_ s:PassTireState,_ t:PassTireState,_ label:String)throws{
        try numbers([s.front.wheel,s.front.flex,s.front.slide,s.rear.wheel,s.rear.flex,s.rear.slide],[t.front.wheel,t.front.flex,t.front.slide,t.rear.wheel,t.rear.flex,t.rear.slide],label,stage:\.memory)
    }
    mutating func force(_ a:PassTireForces,_ b:PassTireForces,_ label:String)throws{
        func values(_ f:PassTireForces)->[Double]{[f.front.fx,f.front.fy,f.front.limit,f.front.slip,f.front.longSlip,f.rear.fx,f.rear.fy,f.rear.limit,f.rear.slip,f.rear.longSlip,f.ax,f.ay,f.yawMoment]}
        try numbers(values(a),values(b),label,stage:\.forces)
    }
    mutating func after(_ a:PassMotionAfterForces,_ b:PassMotionAfterForces,_ label:String)throws{
        func values(_ f:PassMotionAfterForces)->[Double]{[f.ax,f.ay,f.gradeForce,f.frontLoad,f.rearLoad,f.yawRate,f.frontWheel,f.rearWheel,f.boost,f.brake,f.handbrake,f.curvature,f.crossSlope,f.impact,f.tumbleRoll,f.tumblePitch,f.burn]}
        try require(a.railGap==b.railGap && a.airborne==b.airborne && a.modernDeflection==b.modernDeflection && a.bodyContact==b.bodyContact && a.prototype==b.prototype,label+" motion flags")
        try numbers(values(a),values(b),label,stage:\.motion)
    }
    mutating func free(_ a:CityFreeMotion,_ b:Free,_ label:String)throws{
        func fields(_ f:PassMotionState)->[Double]{[f.v,f.vx,f.x,f.s,f.yaw,f.heading,f.slip,f.longitudinal,f.lateral,f.frontWheel,f.rearWheel,f.yawRate]}
        try require(a.frame.recovering==b.frame.recovering,label+" recovery")
        try numbers(fields(a.frame),fields(b.frame),label+" frame",stage:\.world)
        try numbers([a.x,a.z,a.s,a.mx,a.mz,a.azimuth],[b.x,b.z,b.s,b.mx,b.mz,b.azimuth],label+" map",stage:\.world)
    }
}
@main struct CityVehicleTyreChecks{
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let a=CommandLine.arguments
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let s=oracle.setup,t=StockPassTireData.profiles[31],q=PassSuspensionData.profiles[31],m=PassSessionData.profiles[31]
        try require(s.sourceRevision==CityTileGrid.sourceRevision&&s.ruleset==CityVehicleSupportReference.ruleset&&s.vehicleID==31&&s.name==t.name&&s.name==q.name&&s.name==m.name,"stock identity")
        try require([s.mass,s.track,s.cgHeight,s.stiffness,s.damping,s.inertia,s.wheelbase,s.frontWeight]==[q.mass,q.track,q.cgHeight,q.stiffness,q.damping,m.inertia,q.wheelbase,q.frontWeight],"source mass/axle geometry/spring/inertia")
        try require([s.mass,s.wheelbase,s.frontWeight,s.radius,s.driveFront,s.brakeBias,s.balance,s.diff,s.grip,s.rearDriveGrip,s.launchBite]==[t.mass,t.wheelbase,t.frontWeight,t.radius,t.driveFront,t.brakeBias,t.balance,t.diff,t.grip,t.rearDriveGrip,t.launchBite]&&s.splitDrift==t.splitDrift&&s.driftPack==t.driftPack,"source tyre profile")
        try require(oracle.gains.map(\.bitPattern)==[0x3fb85c933156a630,0x3fa3aa6b47d5f090,0x3fed54cb029c9ff4],"actual fixed scrub/landing gains")
        let tyres=try CityVehicleTyres(referenceTrig:.node24LinuxX64),platform=try CityVehicleTyres(),controls=try CityVehicleControls(referenceTrig:.node24LinuxX64)
        var errors=ErrorCounts(),platformErrors=ErrorCounts(),liveCount=0,componentCount=0,cascaded=0,liveScrubChained=0,refused=0,seams=0
        var reverse=0,braking=0,drive=0,curb=0,verge=0,accel=0,zeroLoad=0,bump=0,droop=0,landing=0,shift=0,nitro=0,signed=0,sideFx=0,resync=0
        var priority:[CityTyreReceipt]=[]
        for trace in oracle.traces{
            let motion=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64)
            let token=motion.begin();_=try motion.admit(CityTileGrid.scopeIDs,lease:token)
            let stable=try motion.supportSnapshot(lease:token)
            let live=trace.kind=="live-city";var chained:CityTyreReceipt?,previousControls:CityControlsState?;seams+=trace.seams
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1)
                let input:CityTyreInput,prep:CityMotionPrepared?
                if live{
                    guard let world=row.world,let floor=row.prior,let raw=row.raw,let c=row.controlsInput,let old=row.controlsBefore else{throw Fail(label+" missing authentic live prior")}
                    let p=try motion.prepare(world,prior:floor.support,command:raw,lease:token);prep=p
                    let ci=CityControlsInput(prepared:p,axPrevious:c.observation.axPrevious,ayPrevious:c.observation.ayPrevious,frontLoad:c.observation.frontLoad,rearLoad:c.observation.rearLoad)
                    try require(ci==c,label+" exact x10 -> x11 source context")
                    if let previousControls{try require(previousControls==old,label+" chained x11 state")}
                    if row.burn>0 {
                        do{_=try controls.candidate(state:old,input:ci);throw Fail(label+" accepted actual line lock in controls")}
                        catch CityControlsError.unsupportedLineLock{}
                        do{_=try tyres.candidate(state:row.priorState,input:row.tyreInput);throw Fail(label+" accepted actual held-axle response")}
                        catch CityTyreError.unsupportedScope{refused+=1;chained=nil;previousControls=nil;continue}
                    }
                    let result=try controls.candidate(state:previousControls ?? old,input:ci)
                    try require(result.state==row.tyreInput.controls,label+" exact x11 source force input")
                    if result.state.drivetrain.gear != old.drivetrain.gear{shift+=1}
                    previousControls=result.state
                    input = .init(prepared:p,controls:result,axPrevious:c.observation.axPrevious,ayPrevious:c.observation.ayPrevious,impact:row.tyreInput.impact)
                    try require(input.body==row.tyreInput.body && input.road==row.tyreInput.road && input.controls==row.tyreInput.controls,label+" x10+x11 -> x12 authentic inputs")
                    if world.body.kerbLift>0{curb+=1}
                }else{input=row.tyreInput;prep=nil}
                var old=row.priorState
                if let chained {
                    var last=chained.state.tyres
                    // Only the source entry wheel resync/static return may
                    // replace wheel speeds. Never replace flex/slide memory.
                    last.front.wheel=row.priorState.tyres.front.wheel;last.rear.wheel=row.priorState.tyres.rear.wheel
                    try errors.tyres(last,row.priorState.tyres,label+" prior chained scrub")
                    old.tyres=last
                    if live{liveScrubChained+=1}
                    else{
                        try errors.spring(chained.state.suspension,row.priorState.suspension,label+" prior chained suspension",stage:\.suspend)
                        try errors.numbers([chained.forces.ax,chained.forces.ay],[input.axPrevious,input.ayPrevious],label+" previous actual force",stage:\.forces)
                        old.suspension=chained.state.suspension;cascaded+=1
                    }
                }
                if old.tyres.front.wheel != input.body.frontWheel || old.tyres.rear.wheel != input.body.rearWheel{resync+=1}
                let result=try tyres.candidate(state:old,input:input)
                try errors.spring(result.load,row.load,label+" load/heave",stage:\.load)
                try errors.force(result.forces,row.forces,label+" actual tyre/moment")
                try errors.tyres(result.state.tyres,row.after.tyres,label+" wheel/flex/slide")
                try errors.spring(result.state.suspension,row.after.suspension,label+" upright suspend",stage:\.suspend)
                try errors.after(result.motion,row.motion,label+" actual post-force seam")
                let p=try platform.candidate(state:row.priorState,input:row.tyreInput)
                try platformErrors.spring(p.load,row.load,label+" platform load",stage:\.load)
                try platformErrors.force(p.forces,row.forces,label+" platform tyre")
                try platformErrors.tyres(p.state.tyres,row.after.tyres,label+" platform memory")
                try platformErrors.spring(p.state.suspension,row.after.suspension,label+" platform suspend",stage:\.suspend)
                if let prep,let source=row.free{
                    let native=try motion.finish(prep,after:result.motion)
                    try errors.free(native,source,label+" composed x10 -> x11 -> x12 -> x10")
                    if native.frame.s<0{signed+=1};liveCount+=1
                }else{componentCount+=1}
                if input.road.reverse{reverse+=1};if input.controls.assists.nitro>0.001{nitro+=1}
                if result.forces.rear.fx<0{braking+=1};if result.forces.rear.fx>0{drive+=1};if abs(result.forces.front.fy)>1e-8{sideFx+=1}
                if input.road.grip==0.86{verge+=1};if abs(input.road.normalAccel)>1e-10{accel+=1}
                if result.load.support==0{zeroLoad+=1};if result.load.deflection == -0.131{bump+=1};if result.load.deflection==0.081{droop+=1};if result.load.touchSpeed>0{landing+=1}
                if trace.name.hasPrefix("source-rear-clutch-priority-"){priority.append(result)}
                if i%100==0{let repeated=try tyres.candidate(state:old,input:input);try require(repeated==result,label+" pure pause candidate")}
                chained=result
            }
            try require(try motion.supportSnapshot(lease:token)==stable,trace.name+" mutated wheel-patch owner")
            try require(motion.retire(token),trace.name+" retire")
        }
        try require(priority.count==2&&priority[0]==priority[1],"stock rear clutch must outrank generic street clutch")
        try require(liveCount>1500&&componentCount>700&&cascaded>700&&liveScrubChained>1600&&refused==1&&reverse>100&&braking>100&&drive>100&&sideFx>100&&curb>50&&verge>100&&accel>100&&zeroLoad>10&&bump>0&&droop>0&&landing>100&&shift>0&&nitro>100&&signed>100&&seams>=3&&resync==1,"missing discriminating source witness")
        let row=oracle.traces[0].rows[0],input=row.tyreInput,old=row.priorState,r=input.road
        func modified(road:CityTyreRoad?=nil,burn:Double=0,body:PassMotionState?=nil)->CityTyreInput{
            .init(body:body ?? input.body,controls:input.controls,road:road ?? r,axPrevious:input.axPrevious,ayPrevious:input.ayPrevious,impact:input.impact,burn:burn)
        }
        let baseline=try tyres.candidate(state:old,input:input)
        do{_=try tyres.candidate(state:old,input:input,dt:1.0/60);throw Fail("accepted variable timestep")}
        catch CityTyreError.invalidInput{}
        for road in [CityTyreRoad(free:false,citySport:true,streetClutch:true,reverse:false,practice:false,airborne:false,slope:0,crossSlope:0,normalAccel:0,grip:1),
                     .init(free:true,citySport:true,streetClutch:true,reverse:false,practice:false,airborne:false,slope:0,crossSlope:0,normalAccel:0,grip:0.73),
                     .init(free:true,citySport:true,streetClutch:true,reverse:false,practice:false,airborne:true,slope:0,crossSlope:0,normalAccel:0,grip:1)]{
            do{_=try tyres.candidate(state:old,input:modified(road:road));throw Fail("accepted unsupported road/wet/airborne")}
            catch CityTyreError.unsupportedScope{}
        }
        do{_=try tyres.candidate(state:old,input:modified(burn:0.01));throw Fail("accepted unsupported held-axle burn")}
        catch CityTyreError.unsupportedScope{}
        var tilted=old;tilted.suspension.tumbleRoll=0.001
        do{_=try tyres.candidate(state:tilted,input:input);throw Fail("accepted rigid body contact")}
        catch CityTyreError.unsupportedScope{}
        var bad=old;bad.tyres.front.flex = .nan
        do{_=try tyres.candidate(state:bad,input:input);throw Fail("accepted invalid tyre memory")}
        catch CityTyreError.invalidState{}
        var frame=input.body;frame.longitudinal+=0.1
        do{_=try tyres.candidate(state:old,input:modified(body:frame));throw Fail("accepted unprepared body frame")}
        catch CityTyreError.invalidInput{}
        try require(try tyres.candidate(state:old,input:input)==baseline && old==row.priorState,"refusal changed prior candidate")
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityVehicleTyres(scope:scope);throw Fail("accepted unsupported scope")}
            catch CityTyreError.unsupportedScope{}
        }
        // Missing real terrain prevents x10 preparation BEFORE x11/x12.
        let unavailable=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64),lease=unavailable.begin();_=try unavailable.admit([170,171],lease:lease)
        guard let pose=row.world,let floor=row.prior,let raw=row.raw else{throw Fail("missing spawn witness")}
        do{_=try unavailable.prepare(pose,prior:floor.support,command:raw,lease:lease);throw Fail("advanced force path from missing terrain")}
        catch CityTileError.unavailableTile{}
        print("\(liveCount) actual live source x10+x11+x12+x10 motion candidates, \(componentCount) actual source chained load/tyres/suspend, \(cascaded) chained full component and \(liveScrubChained) live scrub histories, \(refused) positive line-lock refused")
        print("\(errors.comparisons) original source numerical comparisons, \(errors.exact) exact; max load \(errors.load), forces \(errors.forces), memory \(errors.memory), suspend \(errors.suspend), motion \(errors.motion), world \(errors.world)")
        print("Linux platform unchained: \(platformErrors.comparisons) comparisons, \(platformErrors.exact) exact; max load \(platformErrors.load), forces \(platformErrors.forces), memory \(platformErrors.memory), suspend \(platformErrors.suspend)")
        print("reverse \(reverse), signed displacement \(signed), drive/brake force \(drive)/\(braking), lateral \(sideFx), curb \(curb), verge \(verge), normalAccel \(accel), zero load \(zeroLoad), heave bump/droop \(bump)/\(droop), landing tail \(landing), shift \(shift), nitro \(nitro), seams \(seams), true wheel rebase \(resync); rear clutch priority and negative wet/flight/burn/rigid/missing/invalid gates passed")
    }
}
