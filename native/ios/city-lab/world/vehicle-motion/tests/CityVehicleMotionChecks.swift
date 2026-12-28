import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Floor:Decodable{
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport{
        let k:CitySupportKind
        switch kind {case "terrain":k = .terrain;case "pool":k = .pool(id!);case "solid":k = .solid(id!);case "mouthRail":k = .mouthRail(id!);default:preconditionFailure("bad oracle kind")}
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct Road:Decodable{let slope,crossSlope,grip,normalAccel,launch:Double;let free,citySport,streetClutch,practice,reverse:Bool;let overdrive,extraSoloNitro:Double}
private struct Free:Decodable{let frame:PassMotionState,stationary:Bool,x,z,s,mx,mz,azimuth:Double}
private struct Settled:Decodable{let ground:Floor;let altitude,airY,airV,grade,bank,airPitch,v,vx,heading,yaw,slip:Double}
private struct Row:Decodable{
    let input:CityMotionPose,prior:Floor,command:PassAssistCommand,prepared:PassMotionState,pedals:CityMotionPedals,surface:Road
    let after:PassMotionAfterForces,free:Free,settled:Settled?
    let wallCandidates:Int,ridgeEnvelope,joined,flight,postFlightAir:Bool,tile:Int,wheelResynchronized,stationary:Bool
}
private struct Trace:Decodable{let name:String,rows:[Row]}
private struct Oracle:Decodable{
    struct Setup:Decodable{let vehicleID:Int,name:String,mass,drag:Double,ruleset,sourceRevision:String}
    let setup:Setup,traces:[Trace]
}
private struct Errors{
    var frame=0.0,world=0.0,settled=0.0,road=0.0
    var comparisons=0
    mutating func numbers(_ a:[Double],_ b:[Double],_ label:String,stage:WritableKeyPath<Errors,Double>)throws{
        try require(a.count==b.count,"\(label) size")
        for (i,pair) in zip(a,b).enumerated(){
            let (x,y)=pair,e=abs(x-y)
            if !x.isFinite || !y.isFinite || e>max(2e-12,abs(y)*2e-13){throw Fail("\(label)[\(i)] \(x) != \(y), error \(e)")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1
        }
    }
    mutating func frames(_ got:PassMotionState,_ want:PassMotionState,_ label:String)throws{
        try require(got.recovering==want.recovering,"\(label) recovering")
        try numbers([got.v,got.vx,got.x,got.s,got.yaw,got.heading,got.slip,got.longitudinal,got.lateral,got.frontWheel,got.rearWheel,got.yawRate],
                    [want.v,want.vx,want.x,want.s,want.yaw,want.heading,want.slip,want.longitudinal,want.lateral,want.frontWheel,want.rearWheel,want.yawRate],label,stage:\.frame)
    }
    mutating func freeMotion(_ got:CityFreeMotion,_ want:Free,_ label:String)throws{
        try frames(got.frame,want.frame,label+" free frame")
        try require(got.stationary==want.stationary,label+" stationary")
        try numbers([got.x,got.z,got.s,got.mx,got.mz,got.azimuth],[want.x,want.z,want.s,want.mx,want.mz,want.azimuth],label+" world",stage:\.world)
    }
    mutating func settlement(_ got:CitySettledMotion,_ want:Settled,_ label:String)throws{
        try require(got.ground==want.ground.support,label+" arrival support identity")
        try numbers([got.altitude,got.airY,got.airV,got.grade,got.bank,got.airPitch,got.v,got.vx,got.heading,got.yaw,got.slip],
                    [want.altitude,want.airY,want.airV,want.grade,want.bank,want.airPitch,want.v,want.vx,want.heading,want.yaw,want.slip],label+" settled",stage:\.settled)
    }
}
@main struct CityVehicleMotionChecks{
    @MainActor static func main(){
        do{try checks()}catch{print("FAIL: \(error)");exit(1)}
    }
    @MainActor static func checks()throws{
        let a=CommandLine.arguments
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(oracle.setup.vehicleID==31 && oracle.setup.name=="ZXC mobile" && oracle.setup.mass==1345 && oracle.setup.drag==0.73 && oracle.setup.ruleset==CityVehicleSupportReference.ruleset && oracle.setup.sourceRevision==CityTileGrid.sourceRevision,"source setup")
        var errors=Errors(),preparedCount=0,freeCount=0,settledCount=0,signed=0,stationary=0,reversing=0,kerb=0,curved=0,graded=0,resync=0
        var burnRefusal=0,wallRefusal=0,ridgeRefusal=0,flightRefusal=0,seams=0,pool=0,reverseNitro=0
        let ids=CityTileGrid.scopeIDs
        for trace in oracle.traces{
            let bridge=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64)
            let token=bridge.begin();_=try bridge.admit(ids,lease:token)
            let pristine=try bridge.supportSnapshot(lease:token)
            var lastTile:Int?,lastStation=0.0
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1)
                let p=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:token)
                preparedCount+=1
                try require(p.time==row.input.time+1.0/120.0,label+" 120 Hz time")
                try errors.frames(p.body,row.prepared,label+" prepared")
                try require(p.pedals==row.pedals,label+" exact source pedals \(p.pedals) vs \(row.pedals)")
                try require(p.wheelResynchronized==row.wheelResynchronized,label+" wheel rebase")
                let road=p.surface,e=row.surface
                try require(road.free==e.free && road.citySport==e.citySport && road.streetClutch==e.streetClutch && road.practice==e.practice && road.reverse==e.reverse,label+" context identities")
                try errors.numbers([road.slope,road.crossSlope,road.load.grip,road.load.normalAccel,road.load.launch,road.overdrive,road.extraSoloNitro],
                                   [e.slope,e.crossSlope,e.grip,e.normalAccel,e.launch,e.overdrive,e.extraSoloNitro],label+" context",stage:\.road)
                if p.pedals.reverse{reversing+=1;if row.command.nitro{try require(p.pedals.command.brake==1 && !p.pedals.command.nitro,label+" reverse nitro maps to brake");reverseNitro+=1}};if row.input.body.kerbLift>0{kerb+=1}
                if abs(row.input.body.azimuth)>0.001 && abs(row.after.yawRate)>0.001{curved+=1}
                if abs(road.slope)>0.01 && abs(road.crossSlope)>0.01{graded+=1}
                if p.wheelResynchronized{resync+=1}
                if row.prior.kind=="pool"{try require(!road.streetClutch,label+" pool must not engage street clutch");pool+=1}
                if row.after.burn>0 {
                    do{_=try bridge.finish(p,after:row.after);throw Fail(label+" accepted actual line lock")}
                    catch CityMotionError.unsupportedForcePath{burnRefusal+=1}
                    continue
                }
                let free=try bridge.finish(p,after:row.after)
                freeCount+=1
                try errors.freeMotion(free,row.free,label)
                if free.frame.s<0{try require(free.s>row.input.s,label+" signed reverse odometer");signed+=1}
                if free.stationary{stationary+=1}
                if let lastTile,lastTile != row.tile{seams+=1};lastTile=row.tile
                try require(free.s>=lastStation,label+" total odometer")
                lastStation=free.s
                if row.ridgeEnvelope || row.flight || row.wallCandidates>0{
                    do{_=try bridge.settleGrounded(p,after:row.after);throw Fail(label+" accepted unsupported settlement")}
                    catch CityMotionError.unsupportedRidge{try require(row.ridgeEnvelope && row.joined,label+" false ridge refusal");ridgeRefusal+=1}
                    catch CityMotionError.unsupportedFlight{try require(row.flight && row.postFlightAir,label+" false flight refusal");flightRefusal+=1}
                    catch CityMotionError.unsupportedWall{try require(row.wallCandidates>0,label+" false wall refusal");wallRefusal+=1}
                }else {
                    let settled=try bridge.settleGrounded(p,after:row.after)
                    guard let witness=row.settled else{throw Fail(label+" missing observed grounded stage")}
                    try errors.settlement(settled,witness,label);settledCount+=1
                    // Paused sample: readout redraw/repeated pure candidate
                    // cannot change the prior support patch owner or clock.
                    if i%120==0{let second=try bridge.settleGrounded(p,after:row.after);try require(second==settled,label+" value replay")}
                }
                let history=try bridge.supportSnapshot(lease:token)
                try require(history==pristine,label+" motion mutated unowned wheel history/time")
            }
            try require(bridge.retire(token),trace.name+" retire")
        }
        try require(preparedCount>2000&&freeCount>2000&&settledCount>2000&&signed>100&&reversing>100&&stationary>100&&kerb>100&&curved>100&&graded>10&&resync>=1&&seams>=3,"missing trajectory discrimination")
        try require(burnRefusal==1&&ridgeRefusal==1&&flightRefusal==1&&wallRefusal>=1&&pool==1&&reverseNitro==1,"missing real unsupported source cases")
        // Missing initial prior terrain, stale captured window, failed
        // admission preserving current authority, and explicit re-entry.
        let bridge=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64)
        let token=bridge.begin(),row=oracle.traces[0].rows[0]
        _=try bridge.admit(ids,lease:token)
        let prep=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:token)
        let original=try bridge.settleGrounded(prep,after:row.after)
        let stable=try bridge.supportSnapshot(lease:token)
        do{_=try bridge.admit([169,170],lease:token);throw Fail("accepted invalid tile set")}
        catch CityTileError.invalidWindow{}
        try require(try bridge.settleGrounded(prep,after:row.after)==original,"failed admission changed previous preparation")
        _=try bridge.admit([188,189],lease:token)
        do{_=try bridge.finish(prep,after:row.after);throw Fail("stale window preparation advanced")}
        catch CityMotionError.stalePreparation{}
        // Arrival lookahead refusal independent from the free-motion result.
        var arrivalMissing=false
        for r in oracle.traces[0].rows{
            guard r.input.body.z>=120,r.free.z>=120 else{continue}
            do{
                let next=try bridge.prepare(r.input,prior:r.prior.support,command:r.command,lease:token)
                _=try bridge.finish(next,after:r.after)
                do{_=try bridge.settleGrounded(next,after:r.after)}catch CityTileError.unavailableTile{arrivalMissing=true;break}
            }catch CityTileError.unavailableTile{continue}
        }
        try require(arrivalMissing,"no actual arrival lookahead missing-neighbor counterexample")
        _=try bridge.admit([170,171],lease:token)
        do{_=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:token);throw Fail("missing prior admitted")}
        catch CityTileError.unavailableTile{}
        _=try bridge.admit(ids,lease:token)
        let retry=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:token)
        try require(try bridge.settleGrounded(retry,after:row.after)==original,"re-entry changed result")
        // Fail closed on false prior, NaN and wrong dt, source force branch.
        let falseFloor=CityFloorSupport(y:row.prior.y+0.001,gx:row.prior.gx,gz:row.prior.gz,kind:row.prior.support.kind)
        do{_=try bridge.prepare(row.input,prior:falseFloor,command:row.command,lease:token);throw Fail("forged prior admitted")}
        catch CityMotionError.mismatchedPriorFloor{}
        do{_=try bridge.prepare(row.input,prior:row.prior.support,command:.init(steer:.nan,throttle:0,brake:0,handbrake:0,nitro:false),lease:token);throw Fail("invalid command accepted")}
        catch CityMotionError.invalidCommand{}
        do{_=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:token,dt:1.0/60);throw Fail("variable dt admitted")}
        catch CityMotionError.invalidState{}
        let f=row.after
        let bogusBody=PassMotionAfterForces(ax:f.ax,ay:f.ay,gradeForce:f.gradeForce,frontLoad:f.frontLoad,rearLoad:f.rearLoad,
            yawRate:f.yawRate,frontWheel:f.frontWheel,rearWheel:f.rearWheel,boost:f.boost,brake:f.brake,handbrake:f.handbrake,
            curvature:f.curvature,crossSlope:f.crossSlope,impact:f.impact,railGap:f.railGap,airborne:f.airborne,
            modernDeflection:f.modernDeflection,bodyContact:true,prototype:f.prototype,tumbleRoll:0.01,tumblePitch:f.tumblePitch,burn:f.burn)
        do{_=try bridge.finish(retry,after:bogusBody);throw Fail("unsupported rigid body force advanced")}
        catch CityMotionError.unsupportedForcePath{}
        let earlier=row.input
        let tilted=CityMotionPose(body:earlier.body,time:earlier.time,s:earlier.s,heading:earlier.heading,yaw:earlier.yaw,slip:earlier.slip,
            grade:earlier.grade,bank:earlier.bank,airPitch:earlier.airPitch,landAt:earlier.landAt,gear:earlier.gear,recovering:earlier.recovering,
            rearWheel:earlier.rearWheel,frontWheel:earlier.frontWheel,longitudinal:earlier.longitudinal,lateral:earlier.lateral,yawRate:earlier.yawRate,
            reverse:earlier.reverse,backTimer:earlier.backTimer,tumbleRoll:0.001,tumblePitch:0,bankRate:0,endRate:0)
        do{_=try bridge.prepare(tilted,prior:row.prior.support,command:row.command,lease:token);throw Fail("unsupported rigid body entered force stage")}
        catch CityMotionError.unsupportedScope{}
        try require(try bridge.supportSnapshot(lease:token)==stable,"failed candidate mutated wheel history/time")
        try require(bridge.retire(token),"retire old owner")
        let newer=bridge.begin();_=try bridge.admit(ids,lease:newer)
        do{_=try bridge.finish(retry,after:row.after);throw Fail("retired preparation advanced")}
        catch CityMotionError.unavailableOwner{}
        try require(try bridge.admit(ids,lease:token)==nil,"retired admission resurrected")
        let reentered=try bridge.prepare(row.input,prior:row.prior.support,command:row.command,lease:newer)
        try require(try bridge.settleGrounded(reentered,after:row.after)==original,"fresh owner changed same source sample")
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityVehicleMotionBridge(archive:archive,scope:scope);throw Fail("accepted unsupported scope \(scope)")}
            catch CityMotionError.unsupportedScope{}
        }
        print("City preparation \(preparedCount), signed free \(freeCount), safe grounded projection \(settledCount); actual reverse \(reversing), negative station \(signed), stationary \(stationary), prior curb-lift \(kerb), curved \(curved), graded \(graded), seam crossings \(seams), resync \(resync), pool clutch off \(pool), reverse nitro brake \(reverseNitro)")
        print("\(errors.comparisons) original source numerical comparisons; max frame \(errors.frame), world \(errors.world), grounded \(errors.settled), context \(errors.road)")
        print("Real line-lock/flight/ridge/wall refusals \(burnRefusal)/\(flightRefusal)/\(ridgeRefusal)/\(wallRefusal); missing arrival lookahead, stale/failed/re-entered admissions, pure pause and prior wheel history all passed")
    }
}
