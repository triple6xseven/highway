import Foundation

@main @MainActor enum CityVehicleSupportChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
    struct Oracle:Decodable {
        struct Setup:Decodable {let vehicleID:Int,name:String,wheelbase,track,frontWeight:Double,ruleset:String,dt:Double}
        struct Ground:Decodable{let kind:String,id:Int?,y,gx,gz:Double}
        struct Load:Decodable {
            struct Expected:Decodable {
                let ground:Ground,travelSpeed,slope,crossSlope,verges,grip,normalAccel,launch:Double
                let sampleSpan,forwardHeight,backHeight:Double?
            }
            let pose:CitySupportVehicleBody,expected:Expected,label:String
        }
        struct Curb:Decodable{let x,z,height:Double}
        struct Sample:Decodable{let index:Int,x,z,curbHeight:Double}
        struct Frame:Decodable{
            let beforeStrip,afterStrip:CitySupportVehicleBody,clear:Bool,before:CityWheelPatchMemory
            let input:CitySupportVehicleBody,time:Double,floor:Ground,disposition:CitySupportDisposition,samples:[Sample]
            let after:CitySupportVehicleBody,memory:CityWheelPatchMemory
        }
        struct Trace:Decodable{let name:String,rows:[Frame]}
        struct Coverage:Decodable{
            let loadLaunch,loadStructure,sampled,farClear,clear,pulses,falling,retainedOnClear,suppressed:Int
        }
        let pin,tree,blobSHA:String,setup:Setup,loadRows:[Load],curbs:[Curb],traces:[Trace],coverage:Coverage
    }
    nonisolated static func require(_ yes:Bool,_ why:@autoclosure ()->String)throws{
        if !yes{throw Failure(why())}
    }
    static func close(_ a:Double,_ b:Double,_ name:String,_ maxError:inout Double,tolerance:Double=1e-10)throws{
        maxError=max(maxError,abs(a-b))
        try require(a.isFinite && b.isFinite && abs(a-b)<=tolerance,"\(name): native \(a) source \(b)")
    }
    static func optional(_ a:Double?,_ b:Double?,_ name:String,_ maxError:inout Double)throws{
        switch(a,b){
        case let (.some(x),.some(y)):try close(x,y,name,&maxError)
        case (nil,nil):break
        default:throw Failure("\(name): mismatched actual source sampling branch")
        }
    }
    static func floor(_ a:CityFloorSupport,_ b:Oracle.Ground,_ name:String,_ maxError:inout Double)throws{
        let kind:CitySupportKind
        switch b.kind{
        case "terrain":kind = .terrain
        case "solid":kind = .solid(b.id!)
        case "pool":kind = .pool(b.id!)
        case "mouthRail":kind = .mouthRail(b.id!)
        default:throw Failure("unknown source support")
        }
        try require(a.kind==kind,"\(name): source support identity")
        try close(a.y,b.y,name+" y",&maxError,tolerance:1e-12)
        try close(a.gx,b.gx,name+" gx",&maxError,tolerance:1e-12)
        try close(a.gz,b.gz,name+" gz",&maxError,tolerance:1e-12)
    }
    static func body(_ a:CitySupportVehicleBody,_ b:CitySupportVehicleBody,_ context:String,_ maxError:inout Double)throws{
        try require(a.airborne==b.airborne && a.roadPulse==b.roadPulse && a.roadSound==b.roadSound,
                    "\(context): exact discrete source body channels")
        let fields:[(String,Double,Double)]=[
            ("x",a.x,b.x),("z",a.z,b.z),("altitude",a.altitude,b.altitude),("mx",a.mx,b.mx),("mz",a.mz,b.mz),
            ("v",a.v,b.v),("vx",a.vx,b.vx),("azimuth",a.azimuth,b.azimuth),("loose",a.loose,b.loose),
            ("kerbLift",a.kerbLift,b.kerbLift),("heaveRate",a.heaveRate,b.heaveRate),
            ("deflection",a.deflection,b.deflection),("strut",a.strut,b.strut),("strutRate",a.strutRate,b.strutRate),
            ("pitchRate",a.pitchRate,b.pitchRate),("rollRate",a.rollRate,b.rollRate),
            ("roadKick",a.roadKick,b.roadKick),("roadSide",a.roadSide,b.roadSide)]
        for (k,x,y) in fields{try close(x,y,context+" "+k,&maxError)}
    }
    static func memory(_ a:CityWheelPatchMemory,_ b:CityWheelPatchMemory,_ name:String,_ maxError:inout Double)throws{
        try require(a.ready==b.ready && a.words==b.words,"\(name): exact source Float32 patch words \(a.words) vs \(b.words), ready \(a.ready) vs \(b.ready)")
        try close(a.quiet,b.quiet,name+" quiet",&maxError,tolerance:1e-12)
    }
    static func supportError(_ expected:CityVehicleSupportError,_ name:String,_ run:()throws->Void)throws{
        do{try run();throw Failure("accepted "+name)}
        catch let e as CityVehicleSupportError{try require(e==expected,"wrong refusal \(name): \(e)")}
    }
    static func tileError(_ expected:CityTileError,_ name:String,_ run:()throws->Void)throws{
        do{try run();throw Failure("accepted "+name)}
        catch let e as CityTileError{try require(e==expected,"wrong refusal \(name): \(e)")}
    }

    static func source(_ archive:CityTileArchive,_ o:Oracle)throws{
        let setup=o.setup
        try require(o.pin==CityTileGrid.sourceRevision && o.tree==CityTileGrid.sourceTree && o.blobSHA.count==40 &&
                    setup.vehicleID==CityVehicleSupportReference.vehicleID && setup.name=="ZXC mobile" &&
                    setup.ruleset==CityVehicleSupportReference.ruleset && setup.wheelbase==CityVehicleSupportReference.wheelbase &&
                    setup.track==CityVehicleSupportReference.track && setup.frontWeight==CityVehicleSupportReference.frontWeight &&
                    setup.dt==CityVehicleSupportReference.dt,"actual City stock source setup and ruleset")
        let owner=try CityVehicleSupportOwner(archive:archive,capacity:4),l=owner.begin()
        _=try owner.admit(archive.tileIDs,lease:l)
        let untouched=try owner.snapshot(lease:l)
        var maxLoad=0.0,maxFloor=0.0,maxCurb=0.0,launchCount=0,structureCount=0,air=0,samples=0
        for (i,row) in o.loadRows.enumerated(){
            let e=row.expected,r=try owner.groundLoad(row.pose,lease:l),label="load \(i)/\(row.label) x=\(row.pose.x) z=\(row.pose.z) mx=\(row.pose.mx) mz=\(row.pose.mz)"
            try floor(r.ground,e.ground,label,&maxFloor)
            try require(r.travelSpeed.bitPattern==e.travelSpeed.bitPattern,
                        "\(label): exact original travel speed word native \(r.travelSpeed) source \(e.travelSpeed)")
            for (name,a,b) in [("slope",r.slope,e.slope),("cross",r.crossSlope,e.crossSlope),
                               ("verges",r.verges,e.verges),("grip",r.grip,e.grip),
                               ("normalAccel",r.normalAccel,e.normalAccel),("launch",r.launch,e.launch)]{
                try close(a,b,label+" "+name,&maxLoad)
            }
            try require((r.launch>0)==(e.launch>0),"\(label): discrete actual launch branch")
            try optional(r.sampleSpan,e.sampleSpan,label+" span",&maxLoad)
            try optional(r.forwardHeight,e.forwardHeight,label+" forward",&maxLoad)
            try optional(r.backHeight,e.backHeight,label+" back",&maxLoad)
            if r.launch>0{launchCount+=1}
            if r.ground.kind != .terrain{structureCount+=1}
            if row.pose.airborne{air+=1}
            if r.sampleSpan != nil{samples+=1}
        }
        for (i,row) in o.curbs.enumerated(){
            let h=try owner.curbHeight(x:row.x,z:row.z,lease:l)
            try close(h,row.height,"curb \(i) x=\(row.x),z=\(row.z)",&maxCurb,tolerance:1e-12)
        }
        let south=try owner.curbHeight(x:60,z:229,lease:l),north=try owner.curbHeight(x:60,z:131,lease:l)
        try require(south==0 && north>0,"actual directional Orbital gate curb opening")
        try require(try owner.snapshot(lease:l)==untouched,"pure load/curb queries changed wheel memory")
        let threshold=o.loadRows[2]
        let thresholdNative=try owner.groundLoad(threshold.pose,lease:l)
        try require(threshold.expected.travelSpeed==4.nextDown && thresholdNative.travelSpeed==4.nextDown &&
                    thresholdNative.sampleSpan==nil,"actual original 4 m/s norm boundary")
        try require(o.loadRows.count==2391 && launchCount==o.coverage.loadLaunch && structureCount==o.coverage.loadStructure &&
                    launchCount==93 && structureCount==67 && o.curbs.count==1792 && air>0 && samples>1000,
                    "actual load/curb coverage")
        print("CITY_GROUND_LOAD_SOURCE_PASS samples=\(o.loadRows.count) terrainLookAhead=\(samples) positiveLaunch=\(launchCount) exactSpeedWords=\(o.loadRows.count) structure=\(structureCount) airborne=\(air) maxNumeric=\(maxLoad) maxFloor=\(maxFloor)")
        print("CITY_CURB_SOURCE_PASS samples=\(o.curbs.count) maxAbsolute=\(maxCurb) orbitalDirectionalCut=true")

        var maxBody=0.0,maxMemory=0.0,maxSamples=0.0,frameCount=0,states=[CitySupportDisposition:Int]()
        var pulses=0,falling=0,retained=0,suppressed=0,patchWords=0,actualSamples=0
        for trace in o.traces{
            let lease=owner.begin()
            _=try owner.admit(archive.tileIDs,lease:lease)
            for (i,row) in trace.rows.enumerated(){
                let name=trace.name+"/\(i)"
                let stripped=try row.beforeStrip.strippingPriorKerbLift()
                try body(stripped,row.afterStrip,name+" source prologue",&maxBody)
                if row.clear{try owner.clearWheelContact(lease:lease)}
                let before=try owner.snapshot(lease:lease)
                try memory(before.patchMemory,row.before,name+" before",&maxMemory)
                let r=try owner.wheelContact(row.input,time:row.time,lease:lease)
                try require(r.disposition==row.disposition && r.samples.count==row.samples.count,
                            "\(name): source wheel branch/samples native \(r.disposition) source \(row.disposition)")
                try floor(r.ground,row.floor,name,&maxFloor)
                try body(r.body,row.after,name+" after",&maxBody)
                try memory(r.memory,row.memory,name+" after",&maxMemory)
                let after=try owner.snapshot(lease:lease)
                try require(after.patchMemory==r.memory && after.time==row.time,"\(name): committed support memory/time")
                for (j,pair) in zip(r.samples,row.samples).enumerated(){
                    let a=pair.0,b=pair.1
                    try require(a.index==b.index,"\(name): wheel order")
                    try close(a.x,b.x,name+" wheel \(j) x",&maxSamples)
                    try close(a.z,b.z,name+" wheel \(j) z",&maxSamples)
                    try close(a.curbHeight,b.curbHeight,name+" wheel \(j) height",&maxSamples,tolerance:1e-12)
                    actualSamples+=1
                }
                states[r.disposition,default:0]+=1
                if r.body.roadPulse>row.input.roadPulse{pulses+=1}
                if before.patchMemory.ready && before.patchMemory.words.contains(where:{$0 != 0}) &&
                    r.memory.words.allSatisfy({$0==0}) && r.body.heaveRate != row.input.heaveRate{falling+=1}
                if r.disposition == .clear && before.patchMemory.words.contains(where:{$0 != 0}) &&
                    before.patchMemory.words==r.memory.words{retained+=1}
                if r.disposition == .sampled && before.patchMemory.quiet>row.time &&
                    r.body.heaveRate != row.input.heaveRate && r.body.roadPulse==row.input.roadPulse{suppressed+=1}
                frameCount+=1;patchWords+=4
            }
        }
        try require(o.traces.count==7 && frameCount==132 && states[.sampled]==o.coverage.sampled &&
                    states[.farClear]==o.coverage.farClear && states[.clear]==o.coverage.clear &&
                    pulses==o.coverage.pulses && falling==o.coverage.falling && retained==o.coverage.retainedOnClear &&
                    suppressed==o.coverage.suppressed,"actual original WheelContact coverage")
        print("CITY_WHEEL_SUPPORT_SOURCE_PASS traces=\(o.traces.count) frames=\(frameCount) sampled=\(states[.sampled]!) farClear=\(states[.farClear]!) clear=\(states[.clear]!) wheelSamples=\(actualSamples) exactPatchWords=\(patchWords) pulses=\(pulses) falling=\(falling) retainedOnClear=\(retained) quietSuppressed=\(suppressed) maxBody=\(maxBody) maxMemory=\(maxMemory) maxSamples=\(maxSamples)")
    }

    static func atomic(_ archive:CityTileArchive,_ o:Oracle)throws{
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            try supportError(.unsupportedScope,"scope \(scope)"){_=try CityVehicleSupportOwner(archive:archive,scope:scope)}
        }
        let a=try CityVehicleSupportOwner(archive:archive,capacity:2),l=a.begin()
        let b=try CityVehicleSupportOwner(archive:archive,capacity:2),r=b.begin()
        let sample=o.traces.first!.rows.first!.input
        try supportError(.inactiveOwner,"query before admission"){_=try a.groundLoad(sample,lease:l)}
        _=try a.admit([171],lease:l)
        _=try b.admit([171,189],lease:r)
        var p=sample
        p.x=12;p.z=45;p.azimuth=0;p.mx=0;p.mz=0;p.v=0;p.vx=0;p.airborne=false
        p.altitude=try a.groundLoad(p,lease:l).ground.y
        let first=try a.wheelContact(p,time:1,lease:l)
        let other=try b.wheelContact(p,time:1,lease:r)
        try require(first.memory==other.memory && first.body==other.body && first.memory.words.contains(where:{$0 != 0}),
                    "establish actual retained nonzero curb contact")
        let before=try a.snapshot(lease:l)

        // Center is admitted and terrain gradient fits, but the stock rear
        // wheels cross into the missing tile. Source prior nonzero word
        // forces sampling even at a road/crosswalk fast-path location.
        var seam=try first.body.strippingPriorKerbLift()
        seam.x=10.5;seam.z=118.9;seam.azimuth=0;seam.mx=0;seam.mz=0;seam.v=0;seam.vx=0
        seam.altitude=try a.groundLoad(seam,lease:l).ground.y
        try tileError(.unavailableTile,"required rear wheel across missing seam"){
            _=try a.wheelContact(seam,time:2,lease:l)
        }
        try require(try a.snapshot(lease:l)==before,"failed source wheel sample changed words/ready/quiet/time")
        // Separately, center and gradient fit, but the actual velocity-
        // direction lookahead crosses into the unloaded southern tile.
        var load=seam;load.x=60;load.z=118;load.mx=0;load.mz=30;load.v=30
        try tileError(.unavailableTile,"required source velocity-direction sample"){
            _=try a.groundLoad(load,lease:l)
        }
        try require(try a.snapshot(lease:l)==before,"failed source groundLoad changed memory")
        try supportError(.invalidTime,"duplicate source time"){_=try a.wheelContact(seam,time:1,lease:l)}
        try supportError(.unclearedLift,"source lift not stripped"){
            var dirty=seam;dirty.kerbLift=0.01;_=try a.wheelContact(dirty,time:2,lease:l)
        }
        try supportError(.unsupportedScope,"loose outside Helios"){
            var dirty=seam;dirty.loose=0.1;_=try a.wheelContact(dirty,time:2,lease:l)
        }
        try tileError(.invalidWindow,"unknown requested tile"){_=try a.admit([171,172],lease:l)}
        try require(try a.snapshot(lease:l)==before,"invalid admission changed support state")
        _=try a.admit([171,189],lease:l)
        try require(try a.snapshot(lease:l)==before,"admitting actual neighbour reset source patch history")
        let retry=try a.wheelContact(seam,time:2,lease:l),continuous=try b.wheelContact(seam,time:2,lease:r)
        try require(retry.body==continuous.body && retry.memory==continuous.memory &&
                    retry.samples==continuous.samples && retry.samples.count==4,"atomic retry differs from uninterrupted owner")
        let saved=seam
        _=try a.admit([171],lease:l)
        let beforeReenter=try a.snapshot(lease:l)
        _=try a.admit([171,189],lease:l)
        try require(try a.snapshot(lease:l)==beforeReenter,"unload/re-enter reset wheel memory")
        let reentered=try a.wheelContact(saved,time:3,lease:l),otherAgain=try b.wheelContact(saved,time:3,lease:r)
        try require(reentered.body==otherAgain.body && reentered.memory==otherAgain.memory,"reentry support differs")
        let fresh=a.begin()
        try supportError(.inactiveOwner,"old owner update"){_=try a.wheelContact(saved,time:4,lease:l)}
        let old=try a.admit([171,189],lease:l)
        try require(old==nil && !a.retire(l),"stale world admission/retirement")
        _=try a.admit([171,189],lease:fresh)
        let freshState=try a.snapshot(lease:fresh)
        try require(freshState.patchMemory==CityWheelPatchMemory() && freshState.time==nil && a.retire(fresh),
                    "fresh owner retained prior support state")
        try supportError(.inactiveOwner,"retired support"){_=try a.groundLoad(saved,lease:fresh)}
        print("CITY_VEHICLE_SUPPORT_OWNER_PASS rearWheelMissing=true velocityLookAheadMissing=true noPartialMemory=true exactRetry=true unloadReenter=true staleOwner=true unsupportedModes=7")
    }
    static func main()throws{
        let args=CommandLine.arguments,archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]))
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        try source(archive,o);try atomic(archive,o)
    }
}
