import Foundation

/// Actual original banked route geometry and source tape replay. Never sends a synthesized input state to the physical runtime.
@main enum OrbitalGroundedChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    struct Identity:Decodable{let id:String,index,layout,direction:Int}
    struct TableRow:Decodable{let station:Double,xBits,zBits:String}
    struct Corridor:Decodable {let min,max:Double,lane:Int,minSlope,maxSlope:Double}
    struct Probe:Decodable{let kind:String,s,x:Double,direction:Int,road:OrbitalRoadContext,point:OrbitalRoadPoint,surface:OrbitalDeckSurface,corridor:Corridor}
    struct RenderRow:Decodable{let s:Double,coords:[Double],points:[[Float]],heading,bank:Double}
    struct Geometry:Decodable {let schemaVersion:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,tableRows:[TableRow],probes:[Probe],renderRows:[RenderRow]}
    struct SourceState:Decodable {let bank:Double?,ground:GroundedPassState,history:GroundedRideHistory,crest:CanyonCrestState}
    struct Pose:Decodable {let s,x,v,vx,yaw,heading,slip,yawRate,longitudinal,lateral,rollRate,pitchRate:Double;let support:Double,bank:Double?,airborne:Bool}
    struct Clock:Decodable {let hits:Int,cooldown,impactPeak:Double}
    struct Rail:Decodable{let fromX,curvature:Double,before,after:Pose,preHistory,postHistory:Clock,touched:Bool}
    struct Velocity:Decodable {let v,vx:Double}
    struct Deck:Decodable {let departure,arrival:OrbitalDeckSurface,slope,vertical,crossSlope,deckGrade,deckGravity,deckAttraction,normalAccel,liftRatio:Double;let departureBodyVelocity,arrivalBodyVelocity:Velocity;let wouldLiftOff:Bool}
    struct Step:Decodable {let command:PassAssistCommand,expected:SourceState,world:OrbitalRoadPoint,actualPrePostRail:Rail,actualDeck:Deck}
    struct Summary:Decodable {
        struct Seam:Decodable {let tick:Int,station:Double}
        struct Flight:Decodable {let tick:Int,station,speed:Double}
        let scenario:String,ticks,hits,takeoffs,landings,rolled,endOver,bodyEntryTicks,contactTicks:Int
        let firstSeam:Seam,firstHit:Int?,station,maxSpeed:Double,firstFlight:Flight?,actualSourceTwin,observerStateUnchangedAgainstUninstrumentedTwin,productActivation:Bool
    }
    struct Drive:Decodable{let schema:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,initial:SourceState,steps:[Step],summary:Summary}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Fault(description:"unsupported scope accepted")}
    static func identity(_ s:Identity)throws {try require(s.id=="ridge14" && s.index==14 && s.layout==2 && s.direction==1,"foreign route")}
    static func scalar(_ cmp:inout EmberChecks.Comparison,_ a:Double,_ b:Double,_ what:String)throws {try cmp.scalar(a,b,what,geometry:false)}
    static func sourceStep(_ ride:GroundedOrbitalRide,_ r:OrbitalGroundedReceipt,_ s:Step,_ tick:Int,_ cmp:inout EmberChecks.Comparison)throws {
        try require(r.disposition == .advanced && r.attemptedTick==tick && r.committedTick==tick && !r.scoringAvailable && r.takeoff?.wouldLiftOff==false && ride.snapshot.ride.crest==nil,"actual banked grounded at \(tick) \(r.disposition) \(r.component ?? "")")
        try require(!s.expected.crest.airborne && s.expected.crest.airY==0 && s.expected.crest.landings==0,"source remained grounded")
        let got=ride.snapshot
        try cmp.all(got.ride.ground,s.expected.ground,"ground \(tick)",geometry:false)
        try cmp.all(got.ride.history,s.expected.history,"history \(tick)",geometry:false)
        try cmp.all(got.sourceBank,s.expected.bank,"source bank \(tick)",geometry:false)
        try cmp.all(ride.worldPoint(),s.world,"world \(tick)",geometry:false)
        guard let d=r.departure,let a=r.arrivingPreRail,let bank=r.attitude,let p=r.preRail,let rail=r.rail,let lift=r.takeoff else{throw Fault(description:"missing actual departure/arrival/rail receipt \(tick)")}
        let source=s.actualDeck,pre=s.actualPrePostRail.before
        try cmp.all(d.surface,source.departure,"departure surface \(tick)",geometry:false)
        try cmp.all(a,source.arrival,"arrival surface \(tick)",geometry:false)
        for (x,y,label) in [(d.speed,source.departureBodyVelocity.v,"departure v"),(d.lateralSpeed,source.departureBodyVelocity.vx,"departure vx"),(d.crossSlope,source.crossSlope,"effective cross gravity"),(d.forces.grade,source.deckGrade,"deck grade gravity"),(d.forces.gravity,source.deckGravity,"deck normal gravity"),(d.forces.attraction,source.deckAttraction,"magnetic load"),(d.forces.normalAccel,source.normalAccel,"normal acceleration"),(d.surface.grade,source.slope,"surface grade"),(d.surface.vertical,source.vertical,"surface vertical"),(p.motion.s,pre.s,"pre-rail station"),(p.motion.x,pre.x,"pre-rail lateral"),(p.motion.v,pre.v,"pre-rail speed"),(p.motion.vx,pre.vx,"pre-rail lateral speed"),(p.motion.yaw,pre.yaw,"pre-rail yaw"),(p.motion.heading,pre.heading,"pre-rail heading"),(p.motion.slip,pre.slip,"pre-rail slip"),(p.motion.longitudinal,pre.longitudinal,"pre-rail longitudinal"),(p.motion.lateral,pre.lateral,"pre-rail body lateral"),(p.motion.yawRate,pre.yawRate,"pre-rail yaw rate"),(p.rollRate,pre.rollRate,"pre-rail roll rate"),(p.pitchRate,pre.pitchRate,"pre-rail pitch rate"),(p.input.fromX,s.actualPrePostRail.fromX,"actual previous owner x"),(p.input.curvature,s.actualPrePostRail.curvature,"arrival curvature"),(p.motion.v,source.arrivalBodyVelocity.v,"pre-rail source arrival v"),(p.motion.vx,source.arrivalBodyVelocity.vx,"pre-rail source arrival vx"),(lift.support,pre.support,"lift support"),(lift.speed,pre.v,"lift pre-rail speed"),(bank.roll,pre.bank ?? .nan,"source pre-rail body-relative bank"),(-lift.normalAccel/(1.08*(lift.deckGravity+lift.deckAttraction)),source.liftRatio,"lift ratio")] {try scalar(&cmp,x,y,"\(label) \(tick)")}
        try require(rail.touched==s.actualPrePostRail.touched && rail.newHit==(s.actualPrePostRail.postHistory.hits>s.actualPrePostRail.preHistory.hits) && !source.wouldLiftOff && !pre.airborne,"actual rail/lift receipt \(tick)")
    }
    static func main()throws {
        let args=CommandLine.arguments;try require(args.count==2,"usage COMPLEX_SOURCE")
        let root=URL(fileURLWithPath:args[1]),dec=JSONDecoder(),geo=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent("orbital-geometry/oracle.json")))
        try identity(geo.route);try require(geo.schemaVersion==1 && geo.sourceRevision==OrbitalBankedRoute.sourceRevision && geo.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && geo.ruleset==StockPassMode.supportedRuleset,"source identity")
        let mode=try StockPassMode(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true),route=try OrbitalBankedRoute(mode:mode)
        try require(route.index==14 && route.layout==2 && route.direction==1 && route.version==4 && route.banked && !route.divided && route.id=="ridge14" && OrbitalBankedRoute.halfWidth==8.6,"typed banked route")
        try require(geo.tableRows.count==4801 && geo.probes.count==12996 && geo.renderRows.count==1201,"frozen source corpus")
        for (i,row) in geo.tableRows.enumerated(){let point=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==point.x.bitPattern && UInt64(row.zBits,radix:16)==point.z.bitPattern,"bit-exact centreline \(i)")}
        var geometry=EmberChecks.Comparison(),count=0,excludedUphill=0
        for v in geo.probes {if v.direction != 1{excludedUphill+=1;continue};count+=1
            try geometry.all(route.context(at:v.s),v.road,"\(v.kind) base road",geometry:true)
            try geometry.all(route.point(at:v.s,lateral:v.x),v.point,"\(v.kind) point",geometry:true)
            try geometry.all(route.surface(at:v.s,lateral:v.x),v.surface,"\(v.kind) banked surface",geometry:true)
            try require(v.corridor.min == -8.6 && v.corridor.max==8.6 && v.corridor.lane==0 && v.corridor.minSlope==0 && v.corridor.maxSlope==0,"original banked outer rail interval")
        }
        try require(count==12055 && excludedUphill==941,"only selected downhill scope")
        for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.coords==[-8.6,0,8.6],"render row identity");for (x,expected) in zip(row.coords,row.points){let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original banked Float32 row \(i)")}}
        try require(try route.context(at:2400).height == -108,"authored drop")
        for i in [-1,0,6,8,9,10,11,12,13,15,16,Int.max]{try reject{_=try OrbitalBankedRoute(mode:mode,index:i)}}
        for layout in [0,1,3]{try reject{_=try OrbitalBankedRoute(mode:mode,layout:layout)}};try reject{_=try OrbitalBankedRoute(mode:mode,direction:-1)};try reject{_=try OrbitalBankedRoute(mode:mode,version:3)};try reject{_=try route.surface(at:0,lateral:8.61)};try reject{_=try route.point(at:.nan,lateral:0)}
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        try reject{_=try GroundedOrbitalRide(vehicleID:1,configuration:cfg)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,layout:3)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,direction:-1)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,event:"attack")};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,forecast:"rain")};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)};try reject{_=try GroundedOrbitalRide(vehicleID:31,configuration:cfg,allowsPracticePureRoll:true)}
        var ordinary=try GroundedPassSession(vehicleID:31,configuration:cfg);let unchanged=ordinary.state,cmd=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        try reject{_=try ordinary.step(command:cmd,road:.init(curvature:0,slope:0,vertical:0,banked:true))};try require(ordinary.state==unchanged,"ordinary banked boolean refused atomically")
        try reject{_=try ordinary.step(command:cmd,road:.init(curvature:0,slope:0,vertical:0,crossSlope:0.1))};try require(ordinary.state==unchanged,"ordinary magnetic/lateral bypass refused atomically")
        #if HIGHWAY_NATIVE_SALTGLASS_ROUTE
        try reject{_=try SaltglassPassRoute(mode:mode,index:14,layout:2)}
        #endif
        try reject{_=try NativeDownhillPracticeRoute(index:14,layout:2,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:15,layout:3,direction:1)}
        print("ORBITAL_NATIVE_BANKED_GEOMETRY_PASS table=4801 downhillProbes=\(count) uphillExcluded=\(excludedUphill) renderWords=10809 numeric=\(geometry.numeric) max=\(geometry.maxAbsolute) productActivation=false")
        let frozen:[(String,Int,Int,Int,Int,Int?)]=[("clean",11044,10608,0,0,nil),("controlled-rail",11438,11002,3,26,8774),("high-grounded",6685,6430,1,2,4728)]
        var allTicks=0,allWords=0,globalMax=0.0
        for (name,count,seamExpected,hitsExpected,touchesExpected,firstHitExpected) in frozen {
            let tape=try dec.decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent("orbital-\(name).json")))
            try identity(tape.route);try require(tape.schema==1 && tape.sourceRevision==geo.sourceRevision && tape.sourceTree==geo.sourceTree && tape.ruleset==geo.ruleset && tape.steps.count==count && tape.summary.actualSourceTwin && tape.summary.observerStateUnchangedAgainstUninstrumentedTwin && !tape.summary.productActivation,"exact actual source tape")
            try require(tape.summary.scenario==name && tape.summary.ticks==count && tape.summary.firstSeam.tick==seamExpected && tape.summary.hits==hitsExpected && tape.summary.contactTicks==touchesExpected && tape.summary.firstHit==firstHitExpected && tape.summary.takeoffs==0 && tape.summary.landings==0 && tape.summary.rolled==0,"frozen actual source case")
            var ride=try GroundedOrbitalRide(vehicleID:31,configuration:cfg),cmp=EmberChecks.Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,maxSpeed=0.0,maxLift=0.0
            try cmp.all(ride.snapshot.ride.ground,tape.initial.ground,"initial ground",geometry:false);try cmp.all(ride.snapshot.ride.history,tape.initial.history,"initial history",geometry:false);try cmp.all(ride.snapshot.sourceBank,tape.initial.bank,"initial bank",geometry:false)
            for (i,s) in tape.steps.enumerated(){let tick=i+1,r=ride.step(s.command);try sourceStep(ride,r,s,tick,&cmp);if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;firstHit=firstHit ?? tick};let p=ride.snapshot.ride.ground.motion;if seam==nil&&p.s>=2400{seam=tick};maxSpeed=max(maxSpeed,p.v);if let l=r.takeoff{maxLift=max(maxLift,-l.normalAccel/(1.08*(l.deckGravity+l.deckAttraction)))}}
            try require(seam==seamExpected && hits==hitsExpected && touches==touchesExpected && firstHit==firstHitExpected && ride.snapshot.ride.ground.motion.s>=2500,"actual physical source terminal")
            try require(abs(ride.snapshot.ride.ground.motion.s-tape.summary.station)<1e-6 && abs(maxSpeed-tape.summary.maxSpeed)<1e-6 && maxLift<1,"final source/magnetic lift")
            allTicks+=count;allWords+=cmp.numeric;globalMax=max(globalMax,cmp.maxAbsolute)
            print("ORBITAL_NATIVE_BANKED_GROUNDED_PASS scenario=\(name) ticks=\(count) seam=\(seam!) hits=\(hits) touches=\(touches) words=\(cmp.numeric) max=\(cmp.maxAbsolute) speed=\(maxSpeed) lift=\(maxLift)")
        }
        try require(allTicks==29167,"all three primary banked tapes")
        print("ORBITAL_PRIMARY_NATIVE_GROUNDED_PASS ticks=\(allTicks) comparisons=\(allWords) max=\(globalMax) productActivation=false")
        // Real source full-flight tape is a separate negative for this restricted owner. Match actual original banked prefix, and then refuse actual flight before its state can commit.
        let flight=try dec.decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent("orbital-actual-flight-roll.json")));try identity(flight.route)
        try require(flight.steps.count==5443 && flight.summary.firstFlight?.tick==3366 && flight.summary.takeoffs==1 && flight.summary.landings==1 && flight.summary.rolled==237 && flight.summary.bodyEntryTicks>0 && flight.steps[3365].actualDeck.wouldLiftOff && flight.steps[3365].expected.crest.airborne,"actual first orbital flight/roll source")
        var limited=try GroundedOrbitalRide(vehicleID:31,configuration:cfg),cmp=EmberChecks.Comparison()
        for (i,s) in flight.steps.prefix(3365).enumerated(){let r=limited.step(s.command);try sourceStep(limited,r,s,i+1,&cmp)}
        let previous=limited.snapshot,r=limited.step(flight.steps[3365].command),source=flight.steps[3365]
        try require(r.disposition == .unsupportedTakeoff && r.attemptedTick==3366 && r.committedTick==3365 && limited.snapshot==previous && r.preRail==nil && r.rail==nil && !r.scoringAvailable,"actual source flight atomic refusal")
        guard let lift=r.takeoff,let d=r.departure else{throw Fault(description:"missing actual flight refusal receipt")}
        try require(lift.wouldLiftOff && lift.support<0.3,"actual banked source lift predicate")
        try cmp.all(d.surface,source.actualDeck.departure,"flight refusal departure deck",geometry:false)
        for (x,y,label) in [(lift.speed,source.actualPrePostRail.before.v,"speed"),(lift.support,source.actualPrePostRail.before.support,"support"),(lift.normalAccel,source.actualDeck.normalAccel,"normalAccel"),(lift.deckGravity,source.actualDeck.deckGravity,"gravity"),(lift.deckAttraction,source.actualDeck.deckAttraction,"attraction")]{try scalar(&cmp,x,y,"flight refusal \(label)")}
        let repeatResult=limited.step(flight.steps[3366].command);try require(repeatResult==r && limited.snapshot==previous,"blocked run does not continue")
        print("ORBITAL_ACTUAL_BANKED_FLIGHT_REFUSAL_PASS first=3366 committed=3365 actualLift=\(-lift.normalAccel/(1.08*(lift.deckGravity+lift.deckAttraction))) support=\(lift.support) prefixComparisons=\(cmp.numeric) max=\(cmp.maxAbsolute) atomic=true noFlightAdmission=true")
    }
}
