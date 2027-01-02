import Foundation
/// Exact actual original source geometry, digital grounded tapes, pre-rail
/// source witnesses, and atomic first unsupported true ramp lift. No flight grant.
@main enum BasslineChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    typealias Identity=SaltglassChecks.Identity
    typealias Geometry=SaltglassChecks.Geometry
    typealias Summary=SaltglassChecks.Summary
    struct FrozenRun {let scenario:String,count,seam,hits,touches:Int;let firstHit:Int?}
    struct PreRail:Decodable {
        let fromX,s,x,v,vx,yaw,heading,slip,support,slope,vertical,airY,airV:Double
        let airborne:Bool
        let landings:Int
    }
    struct Departure:Decodable {let station,grade,vertical,postWheelPreRailSpeed,support,normalAcceleration:Double}
    struct Step:Decodable {let command:PassAssistCommand,expected:GroundedRideSnapshot,preRail:PreRail,departure:Departure,world:EmberRoadPoint}
    struct Event:Decodable {let kind:String,tick:Int,rampCenter:Double,departure:Departure,preRail:PreRail,before,after:GroundedRideSnapshot}
    struct Drive:Decodable {let schema:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,initial:GroundedRideSnapshot,steps:[Step],sourceRampEvents:[Event],summary:Summary}
    struct RampRow:Decodable{struct Source:Decodable{let height,grade,vertical,bank:Double};let s:Double,source:Source,strictInterior:Bool}
    struct RampOracle:Decodable{let sourceRevision,sourceTree,ruleset:String,route:Identity,halfWidth,safeSpeedLowerBound:Double,physicalCorridors:Int,routeBanked,routeDivided:Bool,sourceRampRows:[[Double]],rampRows:[RampRow]}
    enum Impostor:NativeUnbankedCorridorSpec {
        static let sourceRevision=BasslineRouteData.sourceRevision,ruleset=BasslineRouteData.ruleset
        static let version=4,index=16,layout=2,id="ridge16",name="Bassline Highway"
        static let length=2400.0,halfWidth=12.4,step=0.5
        static let knots=BasslineRouteData.knots,crests=BasslineRouteData.crests
        static let centerlineRows=BasslineRouteData.centerlineRows,authoredBase=BasslineRouteData.authoredBase,authoredBands=BasslineRouteData.authoredBands
    }
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Fault(description:"accepted unsupported source identity/scope")}
    static func identity(_ r:Identity)throws {try require(r.id=="ridge16" && r.index==16 && r.layout==2 && r.direction==1,"foreign route identity")}
    static func geometry(root:URL)throws -> (GroundedPassConfiguration,NativeDownhillPracticeRoute,Double) {
        let dec=JSONDecoder(),geo=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent("geometry/oracle.json")))
        try identity(geo.route)
        try require(geo.schemaVersion==1 && geo.sourceRevision==BasslinePassRoute.sourceRevision && geo.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && geo.ruleset==StockPassMode.supportedRuleset,"exact original identity")
        let mode=try StockPassMode(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true),route=try BasslinePassRoute(mode:mode)
        try require(route.id=="ridge16" && route.name=="Bassline Highway" && route.index==16 && route.layout==2 && route.direction==1 && !route.banked && !route.divided && BasslinePassRoute.halfWidth==12.4 && BasslineRailContact.halfWidth==12.4,"exact original native topology")
        try require(geo.tableRows.count==4801 && geo.probes.count==10399 && geo.renderRows.count==1201,"original frozen geometry corpus")
        for (i,row) in geo.tableRows.enumerated(){let point=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==point.x.bitPattern && UInt64(row.zBits,radix:16)==point.z.bitPattern,"bit-exact centreline \(i)")}
        var geom=EmberChecks.Comparison()
        for v in geo.probes {
            try geom.all(route.context(at:v.s),v.road,"\(v.kind) road",geometry:true)
            try geom.all(route.point(at:v.s,lateral:v.x),v.point,"\(v.kind) point",geometry:true)
            try geom.all(route.surface(at:v.s,lateral:v.x),v.surface,"\(v.kind) surface",geometry:true)
            try geom.all(route.corridor(at:v.s,lateral:v.x),v.corridor,"\(v.kind) corridor",geometry:true)
            try require(try route.heading(at:v.s)==route.context(at:v.s).heading && route.curvature(at:v.s)==route.context(at:v.s).curvature && route.height(at:v.s)==route.context(at:v.s).height && route.grade(at:v.s)==route.context(at:v.s).grade && route.vertical(at:v.s)==route.context(at:v.s).vertical,"scalar/context mismatch")
        }
        for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.bank==0,"render row identity");for (x,expected) in [(0.0,row.center),(-12.4,row.left),(12.4,row.right)]{let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 row \(i)")}}
        try require(try route.height(at:2400) == -104.8 && abs(EmberPassRoute(mode:mode).height(at:2400)+139.2)<1e-12 && route.height(at:2400) != SaltglassPassRoute(mode:mode).height(at:2400),"typed source elevation")
        for i in [-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,Int.max]{try reject{_=try BasslinePassRoute(mode:mode,index:i)};try reject{_=try BasslineRailContact(vehicleID:31,mode:mode,index:i)}}
        for layout in [0,1,3]{try reject{_=try BasslinePassRoute(mode:mode,layout:layout)};try reject{_=try BasslineRailContact(vehicleID:31,mode:mode,layout:layout)}}
        try reject{_=try BasslinePassRoute(mode:mode,direction:-1)};try reject{_=try route.point(at:.nan,lateral:0)};try reject{_=try route.point(at:10_000_001,lateral:0)};try reject{_=try BasslinePassRoute(mode:mode,version:3)}
        try reject{_=try NativeUnbankedCorridorRoute<Impostor>(mode:mode)};try reject{_=try NativeUnbankedCorridorRail<Impostor>(vehicleID:31,mode:mode)}
        let selection=try NativeDownhillPracticeRoute(index:16,layout:2,direction:1)
        try require(selection == .bassline && selection.stableID=="downhill/16/layout2/1" && selection.routeID=="ridge16" && selection.title=="Bassline Highway","exact common route")
        try reject{_=try NativeDownhillPracticeRoute(index:16,layout:1,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:16,layout:2,direction:-1)}
        for i in [14,15]{try reject{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1)}};try reject{_=try NativeDownhillPracticeRoute(index:15,layout:3,direction:1)}
        let ramps=try dec.decode(RampOracle.self,from:Data(contentsOf:root.appendingPathComponent("geometry/ramp-oracle.json")))
        try identity(ramps.route)
        try require(ramps.sourceRevision==geo.sourceRevision && ramps.sourceTree==geo.sourceTree && ramps.ruleset==geo.ruleset && ramps.physicalCorridors==1 && ramps.halfWidth==12.4 && !ramps.routeBanked && !ramps.routeDivided && ramps.sourceRampRows==[[770,24,1.2],[1460,22,1]] && ramps.rampRows.count==750,"original exact C2 ramp oracle")
        var rc=EmberChecks.Comparison()
        for x in ramps.rampRows{let c=try route.context(at:x.s);try rc.all(c.height,x.source.height,"ramp height",geometry:true);try rc.all(c.grade,x.source.grade,"ramp grade",geometry:true);try rc.all(c.vertical,x.source.vertical,"ramp vertical",geometry:true);try rc.all(c.bank,x.source.bank,"ramp bank",geometry:true)}
        let bandLimit=BasslineRouteData.authoredBands.reduce(0.0){$0+abs($1.curve)}
        let crestLimit=BasslineRouteData.crests.map{6*abs($0.2)/($0.1*$0.1)}.max()!
        try require(abs(sqrt(1.08*PassSuspension.gravity/(bandLimit+crestLimit))-ramps.safeSpeedLowerBound)<1e-8,"continuous authored geometric lower bound")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        try reject{_=try GroundedBasslineRide(vehicleID:1,configuration:cfg)};try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,layout:1)}
        try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)};try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true,allowsPracticePureRoll:true)}
        try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,forecast:"rain")};try reject{_=try GroundedBasslineRide(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedUnbankedCorridorRide<Impostor>(vehicleID:31,configuration:cfg)}
        print("BASSLINE_NATIVE_GEOMETRY_PASS table=4801 probes=10399 renderWords=10809 numeric=\(geom.numeric) max=\(geom.maxAbsolute) drop=-104.8 width=12.4")
        print("BASSLINE_NATIVE_RAMP_GEOMETRY_PASS dense=750 numeric=\(rc.numeric) max=\(rc.maxAbsolute) continuousSafeLowerBound=\(ramps.safeSpeedLowerBound) noFlightAuthority=true")
        return (cfg,selection,ramps.safeSpeedLowerBound)
    }
    static func load(root:URL,scenario:String)throws->(Drive,[UInt8]) {
        let tape=try JSONDecoder().decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent(scenario+".json")))
        try identity(tape.route)
        try require(tape.schema==1 && tape.sourceRevision==BasslinePassRoute.sourceRevision && tape.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && tape.ruleset==StockPassMode.supportedRuleset && tape.summary.actualSourceTwin && !tape.summary.productActivation && tape.summary.scenario==scenario,"exact original physical tape")
        let packed=Array(try Data(contentsOf:root.appendingPathComponent(scenario+"-commands.bin")))
        try require(packed.count==tape.steps.count*5,"exact original physical wire length")
        return(tape,packed)
    }
    static func wire(_ step:Step,_ packed:[UInt8],_ i:Int)throws {
        let cmd=step.command
        try require([-1.0,0.0,1.0].contains(cmd.steer) && [0.0,1.0].contains(cmd.throttle) && [0.0,1.0].contains(cmd.brake) && cmd.handbrake==0 && !(cmd.throttle>0 && cmd.brake>0),"original fully digital controls")
        let bytes=[UInt8(127+127*Int(cmd.steer)),UInt8(255*Int(cmd.throttle)),UInt8(255*Int(cmd.brake)),UInt8(0),UInt8(cmd.nitro ? 1:0)]
        try require(Array(packed[(i*5)..<(i*5+5)])==bytes,"independent source digital command wire \(i+1)")
    }
    static func checkGround(_ step:Step,_ tick:Int,_ r:EmberGroundedRideReceipt,_ q:GroundedRideReceipt,_ candidate:GroundedBasslineRide,_ unified:NativeGroundedPracticeRide,_ road:NativeGroundedRoad,_ cmp:inout EmberChecks.Comparison)throws->Double {
        try require(r.disposition == .advanced && r.committedTick==tick && r.attemptedTick==tick && !r.scoringAvailable && candidate.snapshot.crest==nil && r.takeoff?.wouldLiftOff==false,"actual ground/takeoff at \(tick) \(r.disposition) \(r.component ?? "")")
        try require(q.disposition==r.disposition && q.committedTick==r.committedTick && q.attemptedTick==r.attemptedTick && q.rail==r.rail && q.takeoff==r.takeoff && q.reverse==r.reverse && q.preRail==r.preRail && unified.snapshot==candidate.snapshot,"common owner mismatch \(tick)")
        try require(step.expected.crest?.airborne==false && step.expected.crest?.airY==0 && step.expected.crest?.landings==0 && !step.preRail.airborne && step.preRail.landings==0,"source remained grounded")
        try cmp.all(candidate.snapshot.ground,step.expected.ground,"ground \(tick)",geometry:false)
        try cmp.all(candidate.snapshot.history,step.expected.history,"history \(tick)",geometry:false)
        let world=try candidate.worldPoint();try cmp.all(world,step.world,"world \(tick)",geometry:false)
        let p=candidate.snapshot.ground.motion,pt=try road.point(at:p.s,lateral:p.x)
        try require(pt.x==world.x && pt.y==world.y && pt.z==world.z,"common projection mismatch")
        guard let lift=r.takeoff,let pre=r.preRail,let depart=r.departure else{throw Fault(description:"missing actual pre-rail and launch witness")}
        // Extra independent source observation at the genuine original rail boundary.
        for (a,e,name) in [(lift.speed,step.departure.postWheelPreRailSpeed,"lift.speed"),(lift.support,step.departure.support,"lift.support"),(lift.departureVertical,step.departure.vertical,"lift.vertical"),(depart.grade,step.departure.grade,"departure.grade"),(pre.motion.s,step.preRail.s,"preRail.s"),(pre.motion.x,step.preRail.x,"preRail.x"),(pre.motion.v,step.preRail.v,"preRail.v"),(pre.motion.vx,step.preRail.vx,"preRail.vx"),(pre.motion.yaw,step.preRail.yaw,"preRail.yaw"),(pre.motion.heading,step.preRail.heading,"preRail.heading"),(pre.motion.slip,step.preRail.slip,"preRail.slip"),(pre.input.fromX,step.preRail.fromX,"preRail.fromX")]{
            try cmp.all(a,e,"original \(tick) "+name,geometry:false)
        }
        let demand = -lift.departureVertical*lift.speed*lift.speed
        try cmp.all(demand,-step.departure.normalAcceleration,"original \(tick) local crest demand",geometry:false)
        try require(demand<1.08*PassSuspension.gravity,"grounded primary source local crest admission")
        return demand
    }
    static func grounded(root:URL,cfg:GroundedPassConfiguration,selection:NativeDownhillPracticeRoute,continuousBound:Double)throws {
        let road=try NativeGroundedRoad(selection,configuration:cfg,referenceTrig:.platform)
        var total=0,totalWords=0,maxAll=0.0
        for f in [FrozenRun(scenario:"clean",count:11159,seam:10717,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:11253,seam:10811,hits:1,touches:1,firstHit:8888),.init(scenario:"high-speed-grounded",count:8476,seam:8167,hits:0,touches:0,firstHit:nil)] {
            let (tape,packed)=try load(root:root,scenario:f.scenario)
            try require(tape.steps.count==f.count && tape.summary.ticks==f.count && tape.summary.hits==f.hits && tape.summary.firstHit==f.firstHit && tape.summary.contactTicks==f.touches && tape.summary.firstSeam.tick==f.seam && tape.summary.takeoffs==0 && tape.summary.landings==0 && tape.summary.rolled==0 && tape.summary.endOver==0 && !tape.summary.flightEnvelope.actualAirborne && tape.sourceRampEvents.isEmpty,"frozen source grounded result")
            var candidate=try GroundedBasslineRide(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
            var cmp=EmberChecks.Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,peak=0.0,maxDemand=0.0
            try cmp.all(candidate.snapshot.ground,tape.initial.ground,"initial ground",geometry:false);try cmp.all(candidate.snapshot.history,tape.initial.history,"initial history",geometry:false)
            for (i,step) in tape.steps.enumerated(){
                try wire(step,packed,i);let tick=i+1,r=candidate.step(step.command),q=unified.step(step.command)
                let demand=try checkGround(step,tick,r,q,candidate,unified,road,&cmp);maxDemand=max(maxDemand,demand)
                if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;if firstHit==nil{firstHit=tick}}
                let p=candidate.snapshot.ground.motion;if seam==nil && p.s>=2400{seam=tick};peak=max(peak,p.v)
            }
            try require(seam==f.seam && hits==f.hits && touches==f.touches && firstHit==f.firstHit && candidate.snapshot.history.hits==f.hits && candidate.snapshot.ground.motion.s>=2500,"actual source terminal")
            try require(abs(candidate.snapshot.ground.motion.s-tape.summary.station)<1e-6 && abs(peak-tape.summary.maxSpeed)<1e-6,"source final station and speed")
            if f.scenario=="high-speed-grounded"{try require(peak>continuousBound && maxDemand<1.08*PassSuspension.gravity,"actual fast route, local crest remains grounded")}
            total+=f.count;totalWords+=cmp.numeric;maxAll=max(maxAll,cmp.maxAbsolute)
            print("BASSLINE_ACTUAL_NATIVE_GROUNDED \(f.scenario) ticks=\(f.count) seam=\(seam!) hits=\(hits) touches=\(touches) firstHit=\(String(describing:firstHit)) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute) maxDemand=\(maxDemand) peak=\(peak)")
        }
        try require(total==30888,"all 3 exact source grounded tapes")
        print("BASSLINE_NATIVE_GROUNDED_PASS ticks=\(total) numeric=\(totalWords) max=\(maxAll) unifiedEqual=\(total) digitalWireEqual=\(total) actualFlightGranted=false productActivation=false")
    }
    static func aerialBoundary(root:URL,cfg:GroundedPassConfiguration,selection:NativeDownhillPracticeRoute)throws {
        let (tape,packed)=try load(root:root,scenario:"high-speed-ramp-air")
        try require(tape.steps.count==7912 && tape.summary.takeoffs==2 && tape.summary.landings==2 && tape.summary.flightEnvelope.actualAirborne && tape.sourceRampEvents.map(\.tick)==[2532,2633,4673,4768] && tape.sourceRampEvents.map(\.kind)==["takeoff","touchdown","takeoff","touchdown"],"actual original full source aerial trajectory")
        let event=tape.sourceRampEvents[0];try require(event.tick==2532 && event.rampCenter==770 && event.before==tape.steps[2530].expected && event.after==tape.steps[2531].expected && event.before.crest?.airborne==false && event.after.crest?.airborne==true && event.preRail.airborne && event.departure.postWheelPreRailSpeed>19 && event.departure.support<0.3 && event.departure.normalAcceleration < -1.08*PassSuspension.gravity,"exact actual first source airborne predicate")
        let road=try NativeGroundedRoad(selection,configuration:cfg,referenceTrig:.platform)
        var candidate=try GroundedBasslineRide(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform),cmp=EmberChecks.Comparison(),maxDemand=0.0
        try cmp.all(candidate.snapshot.ground,tape.initial.ground,"air prefix initial ground",geometry:false);try cmp.all(candidate.snapshot.history,tape.initial.history,"air prefix initial history",geometry:false)
        for i in 0..<2531{let step=tape.steps[i];try wire(step,packed,i);let r=candidate.step(step.command),q=unified.step(step.command);maxDemand=max(maxDemand,try checkGround(step,i+1,r,q,candidate,unified,road,&cmp))}
        let before=candidate.snapshot,worldBefore=try candidate.worldPoint()
        try require(before.history.ticks==2531 && before.ground.tick==2531 && before.crest==nil && unified.snapshot==before,"actual accepted last ground tick")
        let step=tape.steps[2531];try wire(step,packed,2531)
        let r=candidate.step(step.command),q=unified.step(step.command)
        try require(r.disposition == .unsupportedTakeoff && r.attemptedTick==2532 && r.committedTick==2531 && r.takeoff?.wouldLiftOff==true && !r.scoringAvailable && r.rail==nil && r.preRail==nil && r.component==nil,"actual native atomic first takeoff refusal \(r.disposition) \(r.attemptedTick) \(r.committedTick)")
        try require(q.disposition==r.disposition && q.attemptedTick==r.attemptedTick && q.committedTick==r.committedTick && q.takeoff==r.takeoff && q.reverse==r.reverse && q.preRail==nil && q.rail==nil && !q.scoringAvailable && q.component==nil,"common owner same atomic refusal")
        guard let witness=r.takeoff,let dep=r.departure else{throw Fault(description:"missing native refusal witness")}
        try cmp.all(witness.speed,event.departure.postWheelPreRailSpeed,"first source lift speed",geometry:false)
        try cmp.all(witness.departureVertical,event.departure.vertical,"first source lift departure vertical",geometry:false)
        try cmp.all(witness.support,event.departure.support,"first source lift support",geometry:false)
        try cmp.all(dep.grade,event.departure.grade,"first source lift grade",geometry:false)
        try cmp.all(witness.departureVertical*witness.speed*witness.speed,event.departure.normalAcceleration,"first source lift normal acceleration",geometry:false)
        try require(try candidate.snapshot==before && unified.snapshot==before && candidate.worldPoint()==worldBefore,"unsupported actual airborne source tick must not commit pose/load/time")
        let alternate=PassAssistCommand(steer:0,throttle:0,brake:1,handbrake:0,nitro:false)
        try require(candidate.step(step.command)==r && unified.step(step.command)==q && candidate.step(alternate)==r && unified.step(alternate)==q && candidate.snapshot==before && unified.snapshot==before,"terminal stop replay/different command must remain atomic")
        print("BASSLINE_ORIGINAL_TRUE_FLIGHT_ATOMIC_REFUSAL_PASS sourceFirstAirborne=2532 attempted=\(r.attemptedTick) committed=\(r.committedTick) prefixTicks=2531 numeric=\(cmp.numeric) max=\(cmp.maxAbsolute) prefixMaxDemand=\(maxDemand) departureVertical=\(witness.departureVertical) speed=\(witness.speed) support=\(witness.support) normalAcceleration=\(witness.departureVertical*witness.speed*witness.speed) directUnifiedEqual=true unchangedSnapshot=true terminalReplay=true actualFlightGranted=false")
    }
    static func main()throws {
        let args=CommandLine.arguments
        if args.count==3 && args[1]=="--aggressive-diagnostic"{try PairChecks.aggressiveDiagnostic(root:URL(fileURLWithPath:args[2]));return}
        try require(args.count==6,"usage BASSLINE_SOURCE TRIPLE_SOURCE PAIR_SOURCE SALT_SOURCE EMBER_SOURCE")
        let root=URL(fileURLWithPath:args[1]),(cfg,selection,bound)=try geometry(root:root)
        try grounded(root:root,cfg:cfg,selection:selection,continuousBound:bound)
        try aerialBoundary(root:root,cfg:cfg,selection:selection)
        try TripleChecks.main(arguments:["triple-parent",args[2],args[3],args[4],args[5]])
        print("BASSLINE_PRESERVED_TRIPLE_PAIR_SALTGLASS_AND_LAYOUT1_PASS")
    }
}
