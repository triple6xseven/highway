import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Setup:Decodable{
    let sourceRevision,ruleset,name:String,vehicleID:Int
    let lock,steeringRate,wheelbase,frontWeight,rackTrail:Double,driftPack,splitDrift:Bool
    let curve:[[Double]],gears:[Double],finalDrive,radius,redline,idle,driveFront,shiftTime,turbo,torque,efficiency,engineBrake:Double
}
private struct Floor:Decodable{
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport{
        let k:CitySupportKind
        switch kind{case "terrain":k = .terrain;case "pool":k = .pool(id!);case "solid":k = .solid(id!);case "mouthRail":k = .mouthRail(id!);default:preconditionFailure("bad floor oracle")}
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct Row:Decodable{
    let raw:PassAssistCommand?,world:CityMotionPose?,prior:Floor?,input:CityControlsInput,before:CityControlsState,assists:PassAssistState,after:CityControlsState,burn:Double
}
private struct Trace:Decodable{let name,kind:String,seams:Int,rows:[Row]}
private struct Oracle:Decodable{let setup:Setup,gains:[Double],traces:[Trace]}
private struct ErrorCounts{
    var rack=0.0,engine=0.0,comparisons=0,exact=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,stage:WritableKeyPath<ErrorCounts,Double>)throws{
        try require(got.count==want.count,label+" size")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e)")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1;if a==b{exact+=1}
        }
    }
    mutating func states(_ got:CityControlsState,_ want:CityControlsState,_ label:String)throws{
        let a=got.assists,b=want.assists,d=got.drivetrain,e=want.drivetrain
        try require(a.empty==b.empty,label+" empty latch")
        try require(d.gear==e.gear,label+" gear \(d.gear) != \(e.gear)")
        try numbers([a.wheelAngle,a.steer,a.boost,a.brake,a.handbrake,a.nitro,a.tank],
                    [b.wheelAngle,b.steer,b.boost,b.brake,b.handbrake,b.nitro,b.tank],label+" assists",stage:\.rack)
        try numbers([d.rpm,d.shift,d.turbo,d.torque,d.axleTorque,d.overrun],[e.rpm,e.shift,e.turbo,e.torque,e.axleTorque,e.overrun],label+" drivetrain",stage:\.engine)
    }
}
@main struct CityVehicleControlsChecks{
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let a=CommandLine.arguments
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let s=oracle.setup,r=PassAssistData.profiles[31],d=StockPassData.profiles[31]
        try require(s.sourceRevision==CityTileGrid.sourceRevision&&s.ruleset==CityVehicleSupportReference.ruleset&&s.vehicleID==31&&s.name==r.name&&s.name==d.name,"stock identity")
        try require([s.lock,s.steeringRate,s.wheelbase,s.frontWeight,s.rackTrail]==[r.lock,r.steeringRate,r.wheelbase,r.frontWeight,r.rackTrail]&&s.splitDrift==r.splitDrift&&s.driftPack==r.driftPack,"exact source rack profile")
        try require(s.curve==d.curve.map{[$0.0,$0.1]}&&s.gears==d.gears&&[s.finalDrive,s.radius,s.redline,s.idle,s.driveFront,s.shiftTime,s.turbo,s.torque,s.efficiency,s.engineBrake]==[d.finalDrive,d.radius,d.redline,d.idle,d.driveFront,d.shiftTime,d.turbo,d.torque,d.efficiency,d.engineBrake],"exact source engine profile")
        try require(oracle.gains.map(\.bitPattern)==[0x3fd0966f2c7907f6,0x3fcdf60f69d27588,0x3fc8ef42e5c6312c,0x3fc1d4522eec8c80,0x3fcc5041854df7d4],"actual source fixed response gains")
        let controls=try CityVehicleControls(referenceTrig:.node24LinuxX64),platform=try CityVehicleControls()
        var platformErrors=ErrorCounts()
        var errors=ErrorCounts(),liveCount=0,componentCount=0,refused=0,reverse=0,clutchOff=0,shift=0,empty=0,emptyHeld=0,rearm=0,nitro=0,negativeTorque=0,slip=0,seams=0,cascaded=0
        for trace in oracle.traces{
            let motion=try CityVehicleMotionBridge(archive:archive,referenceTrig:.node24LinuxX64)
            let token=motion.begin();_=try motion.admit(CityTileGrid.scopeIDs,lease:token)
            let stable=try motion.supportSnapshot(lease:token)
            let live=trace.kind=="live-city";var chained:CityControlsState?;seams+=trace.seams
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1)
                let input:CityControlsInput
                if live{
                    guard let world=row.world,let floor=row.prior,let raw=row.raw else{throw Fail(label+" missing source prior")}
                    let p=try motion.prepare(world,prior:floor.support,command:raw,lease:token)
                    input = .init(prepared:p,axPrevious:row.input.observation.axPrevious,ayPrevious:row.input.observation.ayPrevious,
                                  frontLoad:row.input.observation.frontLoad,rearLoad:row.input.observation.rearLoad)
                    try require(input==row.input,label+" actual x10-to-x11 input seam")
                }else{input=row.input}
                let previous=chained ?? row.before
                try errors.states(previous,row.before,label+" prior chained")
                if row.burn>0 {
                    do{_=try controls.candidate(state:previous,input:input);throw Fail(label+" accepted actual line-lock")}
                    catch CityControlsError.unsupportedLineLock{refused+=1;chained=nil;continue}
                }
                let result=try controls.candidate(state:previous,input:input)
                // No force/tyre/wheel/position or prior-value mutation. The
                // source control+engine state is threaded by the test only.
                try errors.states(result.state,row.after,label)
                let platformResult=try platform.candidate(state:row.before,input:input)
                try platformErrors.states(platformResult.state,row.after,label+" Linux platform unchained")
                try require(row.assists==row.after.assists,label+" source controls overwritten by drivetrain")
                if chained != nil{cascaded+=1};chained=result.state
                if live{liveCount+=1}else{componentCount+=1}
                if input.road.reverse{reverse+=1};if !input.road.streetClutch{clutchOff+=1}
                if row.after.drivetrain.gear != row.before.drivetrain.gear{shift+=1}
                if row.after.assists.empty{empty+=1};if row.before.assists.empty&&input.command.nitro&&input.command.brake==0{emptyHeld+=1}
                if row.before.assists.empty && !row.after.assists.empty{rearm+=1};if input.command.nitro{nitro+=1}
                if row.after.drivetrain.torque<0{negativeTorque+=1};if abs(input.observation.body.slip)>0.105{slip+=1}
                if i%100==0{let repeated=try controls.candidate(state:previous,input:input);try require(repeated==result,label+" pause/readout candidate perturbed")}
            }
            try require(try motion.supportSnapshot(lease:token)==stable,trace.name+" mutated wheel support owner")
            try require(motion.retire(token),trace.name+" retire")
        }
        try require(liveCount>1500&&componentCount>1500&&cascaded>3000&&reverse>100&&clutchOff>100&&shift>10&&empty>10&&emptyHeld>10&&rearm>0&&nitro>400&&negativeTorque>100&&slip>100&&seams>=3&&refused>=2,"missing discriminating source witness")
        let row=oracle.traces[0].rows[0],input=row.input,prior=row.before
        var bad=prior;bad.drivetrain.rpm = .nan
        do{_=try controls.candidate(state:bad,input:input);throw Fail("accepted invalid engine state")}
        catch CityControlsError.invalidState{}
        do{_=try controls.candidate(state:prior,input:input,dt:1.0/60);throw Fail("accepted variable dt")}
        catch CityControlsError.invalidInput{}
        let c=input.command,o=input.observation,r0=input.road
        let badRoad=CityControlsRoad(free:false,citySport:r0.citySport,streetClutch:r0.streetClutch,practice:false,reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0)
        do{_=try controls.candidate(state:prior,input:.init(observation:o,command:c,road:badRoad));throw Fail("accepted fake Canyon configuration")}
        catch CityControlsError.unsupportedScope{}
        for wrong in [CityControlsRoad(free:true,citySport:false,streetClutch:true,practice:false,reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0),
                      .init(free:true,citySport:true,streetClutch:true,practice:true,reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0),
                      .init(free:true,citySport:true,streetClutch:true,practice:false,reverse:false,driverSport:false,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0),
                      .init(free:true,citySport:true,streetClutch:true,practice:false,reverse:false,driverSport:true,speedAssist:0.9,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0),
                      .init(free:true,citySport:true,streetClutch:true,practice:false,reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0.063,extraSoloNitro:0),
                      .init(free:true,citySport:true,streetClutch:true,practice:false,reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:1)]{
            do{_=try controls.candidate(state:prior,input:.init(observation:o,command:c,road:wrong));throw Fail("accepted unsupported road authority")}
            catch CityControlsError.unsupportedScope{}
        }
        var badFrame=o.body;badFrame.longitudinal+=0.1
        let falseFrame=CityControlsObservation(body:badFrame,axPrevious:o.axPrevious,ayPrevious:o.ayPrevious,frontLoad:o.frontLoad,rearLoad:o.rearLoad,airborne:false)
        do{_=try controls.candidate(state:prior,input:.init(observation:falseFrame,command:c,road:r0));throw Fail("accepted unprepared body velocity")}
        catch CityControlsError.invalidInput{}
        let airborne=CityControlsObservation(body:o.body,axPrevious:o.axPrevious,ayPrevious:o.ayPrevious,frontLoad:o.frontLoad,rearLoad:o.rearLoad,airborne:true)
        do{_=try controls.candidate(state:prior,input:.init(observation:airborne,command:c,road:r0));throw Fail("accepted flight branch")}
        catch CityControlsError.unsupportedScope{}
        let reverseRoad=CityControlsRoad(free:true,citySport:true,streetClutch:true,practice:false,reverse:true,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0)
        do{_=try controls.candidate(state:prior,input:.init(observation:o,command:.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:true),road:reverseRoad));throw Fail("accepted unremapped reverse nitro")}
        catch CityControlsError.unsupportedScope{}
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityVehicleControls(scope:scope);throw Fail("accepted unsupported scope")}
            catch CityControlsError.unsupportedScope{}
        }
        let res=try controls.candidate(state:prior,input:input);try require(prior==row.before && res.state==row.after,"failures mutated valid source state")
        print("\(liveCount) actual live source + x10 preparation, \(componentCount) actual source component candidates, \(cascaded) chained controls/engine, \(refused) positive line-lock refusals")
        print("\(errors.comparisons) numerical comparisons, \(errors.exact) exact; max rack/pedal \(errors.rack), engine \(errors.engine)")
        print("Linux default platform (unchained) \(platformErrors.comparisons) comparisons, \(platformErrors.exact) exact; max rack \(platformErrors.rack), engine \(platformErrors.engine)")
        print("reverse \(reverse), negative torque \(negativeTorque), no street clutch \(clutchOff), shifts \(shift), nitro \(nitro), empty \(empty), empty held \(emptyHeld), rearm \(rearm), slip \(slip), actual seams \(seams); invalid dt/state/airborne/modes/reverse command refused")
    }
}
