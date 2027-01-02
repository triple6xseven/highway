import Foundation

/// Strict fresh-start proof of three typed layout2 corridor routes. Source actual digital held keys; no pose injection or product activation.
@main enum TripleChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    typealias Identity=SaltglassChecks.Identity
    typealias Geometry=SaltglassChecks.Geometry
    typealias Drive=SaltglassChecks.Drive
    struct FrozenRun {let scenario:String,count,seam,hits,touches:Int;let firstHit:Int?}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Fault(description:"accepted unsupported scope")}
    static func identity<Spec:NativeUnbankedCorridorSpec>(_ r:Identity,_ spec:Spec.Type)throws {try require(r.id==Spec.id && r.index==Spec.index && r.layout==2 && r.direction==1,"foreign route identity")}
    enum Impostor:NativeUnbankedCorridorSpec {
        static let sourceRevision=SunlineRouteData.sourceRevision,ruleset=SunlineRouteData.ruleset
        static let version=4,index=11,layout=2,id="ridge11",name="Sunline FM"
        static let length=2400.0,halfWidth=8.9,step=0.5
        static let knots=SunlineRouteData.knots,crests=SunlineRouteData.crests
        static let centerlineRows=SunlineRouteData.centerlineRows,authoredBase=SunlineRouteData.authoredBase,authoredBands=SunlineRouteData.authoredBands
    }
    static func run<Spec:NativeUnbankedCorridorSpec>(_ spec:Spec.Type,root:URL,drop:Double,probeCount:Int,expectedSelection:NativeDownhillPracticeRoute,frozen:[FrozenRun],continuousFlightLowerBound:Double)throws -> (ticks:Int,comparisons:Int,max:Double) {
        let prefix=[11:"sunline",12:"lantern-rest",13:"black-sun"][Spec.index]!,dec=JSONDecoder(),source=root.appendingPathComponent(prefix)
        let geo=try dec.decode(Geometry.self,from:Data(contentsOf:source.appendingPathComponent("geometry/oracle.json")))
        try identity(geo.route,spec)
        try require(geo.schemaVersion==1 && geo.sourceRevision==Spec.sourceRevision && geo.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && geo.ruleset==StockPassMode.supportedRuleset,"source identity")
        let mode=try StockPassMode(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true)
        let route=try NativeUnbankedCorridorRoute<Spec>(mode:mode)
        try require(route.id==Spec.id && route.name==Spec.name && route.index==Spec.index && route.layout==2 && route.direction==1 && !route.banked && !route.divided,"native exact route")
        try require(geo.tableRows.count==4801 && geo.probes.count==probeCount && geo.renderRows.count==1201,"frozen source corpus")
        for (i,row) in geo.tableRows.enumerated(){let point=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==point.x.bitPattern && UInt64(row.zBits,radix:16)==point.z.bitPattern,"bit-exact centreline \(i)")}
        var geom=EmberChecks.Comparison()
        for v in geo.probes {
            try geom.all(route.context(at:v.s),v.road,"\(v.kind) road",geometry:true)
            try geom.all(route.point(at:v.s,lateral:v.x),v.point,"\(v.kind) point",geometry:true)
            try geom.all(route.surface(at:v.s,lateral:v.x),v.surface,"\(v.kind) surface",geometry:true)
            try geom.all(route.corridor(at:v.s,lateral:v.x),v.corridor,"\(v.kind) corridor",geometry:true)
            try require(try route.heading(at:v.s)==route.context(at:v.s).heading && route.curvature(at:v.s)==route.context(at:v.s).curvature && route.height(at:v.s)==route.context(at:v.s).height && route.grade(at:v.s)==route.context(at:v.s).grade && route.vertical(at:v.s)==route.context(at:v.s).vertical,"scalar/context mismatch")
        }
        for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.bank==0,"render row identity");for (x,expected) in [(0.0,row.center),(-Spec.halfWidth,row.left),(Spec.halfWidth,row.right)]{let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 row \(i)")}}
        try require(try route.height(at:2400) == -drop && abs(EmberPassRoute(mode:mode).height(at:2400)+139.2)<1e-12 && route.height(at:2400) != SaltglassPassRoute(mode:mode).height(at:2400),"typed source elevation")
        for i in [-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,Int.max] where i != Spec.index {try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,index:i)};try reject{_=try NativeUnbankedCorridorRail<Spec>(vehicleID:31,mode:mode,index:i)}}
        for layout in [0,1,3]{try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,layout:layout)};try reject{_=try NativeUnbankedCorridorRail<Spec>(vehicleID:31,mode:mode,layout:layout)}}
        try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,direction:-1)};try reject{_=try route.point(at:.nan,lateral:0)};try reject{_=try route.point(at:10_000_001,lateral:0)};try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,version:3)}
        try reject{_=try NativeUnbankedCorridorRoute<Impostor>(mode:mode)};try reject{_=try NativeUnbankedCorridorRail<Impostor>(vehicleID:31,mode:mode)}
        let selection=try NativeDownhillPracticeRoute(index:Spec.index,layout:2,direction:1)
        try require(selection == expectedSelection && selection.stableID=="downhill/\(Spec.index)/layout2/1" && selection.routeID==Spec.id && selection.title==Spec.name,"exact common selector")
        try reject{_=try NativeDownhillPracticeRoute(index:Spec.index,layout:1,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:Spec.index,layout:2,direction:-1)}
        for i in [14,15,16]{try reject{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1)}}
        print("\(prefix.uppercased())_NATIVE_GEOMETRY_PASS table=4801 probes=\(probeCount) renderWords=10809 numeric=\(geom.numeric) max=\(geom.maxAbsolute) drop=-\(drop) width=\(Spec.halfWidth)")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:1,configuration:cfg)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,layout:1)}
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeFlight:true,allowsPracticePureRoll:true)}
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,forecast:"rain")};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedUnbankedCorridorRide<Impostor>(vehicleID:31,configuration:cfg)}
        let commonRoad=try NativeGroundedRoad(selection,configuration:cfg,referenceTrig:.platform)
        try require(NativeUnbankedCorridorRoute<Spec>.halfWidth==Spec.halfWidth && NativeUnbankedCorridorRail<Spec>.halfWidth==Spec.halfWidth,"original physical width")
        let bandLimit=Spec.authoredBands.reduce(0.0){$0+abs($1.curve)}
        let crestLimit=Spec.crests.map{6*abs($0.2)/($0.1*$0.1)}.max()!
        try require(abs(sqrt(1.08*PassSuspension.gravity/(bandLimit+crestLimit))-continuousFlightLowerBound)<1e-8,"continuous authored lift bound")
        var total=0,totalWords=0,allMaximum=0.0,unifiedComparisons=0
        for f in frozen {
            let file=f.scenario+".json",tape=try dec.decode(Drive.self,from:Data(contentsOf:source.appendingPathComponent(file)))
            let packed=Array(try Data(contentsOf:source.appendingPathComponent(f.scenario+"-commands.bin")))
            try require(packed.count==f.count*5,"exact original digital command wire length")
            try identity(tape.route,spec);try require(tape.schema==1 && tape.sourceRevision==geo.sourceRevision && tape.sourceTree==geo.sourceTree && tape.ruleset==geo.ruleset && tape.steps.count==f.count && tape.summary.actualSourceTwin && !tape.summary.productActivation,"exact source tape")
            try require(tape.summary.scenario==f.scenario && tape.summary.hits==f.hits && tape.summary.contactTicks==f.touches && tape.summary.firstHit==f.firstHit && tape.summary.firstSeam.tick==f.seam && tape.summary.takeoffs==0 && tape.summary.landings==0 && tape.summary.rolled==0 && tape.summary.endOver==0 && !tape.summary.flightEnvelope.actualAirborne,"frozen original result")
            var candidate=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
            var cmp=EmberChecks.Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,peak=0.0,minVertical=0.0,maxLiftRatio=0.0,maxDepartureSpeed=0.0
            try cmp.all(candidate.snapshot.ground,tape.initial.ground,"initial ground",geometry:false);try cmp.all(candidate.snapshot.history,tape.initial.history,"initial history",geometry:false)
            for (i,step) in tape.steps.enumerated(){
                let tick=i+1,cmd=step.command
                try require([-1.0,0.0,1.0].contains(cmd.steer) && [0.0,1.0].contains(cmd.throttle) && [0.0,1.0].contains(cmd.brake) && cmd.handbrake==0 && !(cmd.throttle>0 && cmd.brake>0),"original fully digital controls")
                let bytes=[UInt8(127+127*Int(cmd.steer)),UInt8(255*Int(cmd.throttle)),UInt8(255*Int(cmd.brake)),UInt8(0),UInt8(cmd.nitro ? 1:0)]
                try require(Array(packed[(i*5)..<(i*5+5)])==bytes,"independent source digital command wire \(tick)")
                let r=candidate.step(cmd),q=unified.step(cmd)
                try require(r.disposition == .advanced && r.committedTick==tick && r.attemptedTick==tick && !r.scoringAvailable && candidate.snapshot.crest==nil && r.takeoff?.wouldLiftOff==false,"\(file) actual ground/takeoff at \(tick) \(r.disposition) \(r.component ?? "")")
                try require(q.disposition==r.disposition && q.committedTick==r.committedTick && q.attemptedTick==r.attemptedTick && q.rail==r.rail && q.takeoff==r.takeoff && q.reverse==r.reverse && q.preRail==r.preRail && unified.snapshot==candidate.snapshot,"common owner mismatch \(tick)")
                try require(step.expected.crest?.airborne==false && step.expected.crest?.airY==0 && step.expected.crest?.landings==0,"source remained grounded")
                try cmp.all(candidate.snapshot.ground,step.expected.ground,"\(file) ground \(tick)",geometry:false)
                try cmp.all(candidate.snapshot.history,step.expected.history,"\(file) history \(tick)",geometry:false)
                let world=try candidate.worldPoint();try cmp.all(world,step.world,"\(file) world \(tick)",geometry:false)
                let p=candidate.snapshot.ground.motion,pt=try commonRoad.point(at:p.s,lateral:p.x)
                try require(pt.x==world.x && pt.y==world.y && pt.z==world.z,"common projection mismatch");unifiedComparisons+=1
                if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;if firstHit==nil{firstHit=tick}}
                if seam==nil && p.s>=2400{seam=tick};peak=max(peak,p.v)
                if let t=r.takeoff{minVertical=min(minVertical,t.departureVertical);maxLiftRatio=max(maxLiftRatio,-t.departureVertical*t.speed*t.speed/(1.08*PassSuspension.gravity));maxDepartureSpeed=max(maxDepartureSpeed,t.speed)}
            }
            try require(seam==f.seam && hits==f.hits && touches==f.touches && firstHit==f.firstHit && candidate.snapshot.history.hits==f.hits && candidate.snapshot.ground.motion.s>=2500,"actual terminal")
            try require(abs(candidate.snapshot.ground.motion.s-tape.summary.station)<1e-6 && abs(peak-tape.summary.maxSpeed)<1e-6,"source final station and speed")
            try require(maxLiftRatio<1 && maxDepartureSpeed<continuousFlightLowerBound,"actual grounded and continuous analytic safe speed")
            total+=f.count;totalWords+=cmp.numeric;allMaximum=max(allMaximum,cmp.maxAbsolute)
            print("\(prefix.uppercased())_ACTUAL_NATIVE_GROUNDED \(file) ticks=\(f.count) seam=\(seam!) hits=\(hits) touches=\(touches) firstHit=\(String(describing:firstHit)) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute) maxLiftRatio=\(maxLiftRatio) minVertical=\(minVertical) maxDepartureSpeed=\(maxDepartureSpeed)")
        }
        try require(unifiedComparisons==total,"all common owner matches")
        print("\(prefix.uppercased())_SOURCE_PHYSICS_PASS ticks=\(total) numeric=\(totalWords) max=\(allMaximum) unifiedEqual=\(unifiedComparisons) digitalWireEqual=\(unifiedComparisons) noFlight=true productActivation=false")
        return(total,totalWords,allMaximum)
    }
    static func main()throws {
        let args=CommandLine.arguments
        if args.count==3 && args[1]=="--aggressive-diagnostic" {try PairChecks.aggressiveDiagnostic(root:URL(fileURLWithPath:args[2]));return}
        try require(args.count==5,"usage TRIPLE_SOURCE PAIR_SOURCE SALT_SOURCE EMBER_SOURCE")
        let root=URL(fileURLWithPath:args[1])
        let a=try run(SunlineRouteData.self,root:root,drop:43.2,probeCount:10405,expectedSelection:.sunline,frozen:[.init(scenario:"clean",count:11025,seam:10589,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:11062,seam:10626,hits:1,touches:98,firstHit:8705),.init(scenario:"high-speed",count:7923,seam:7614,hits:0,touches:0,firstHit:nil)],continuousFlightLowerBound:161.87457767865175)
        let b=try run(LanternRestRouteData.self,root:root,drop:111,probeCount:10450,expectedSelection:.lanternRest,frozen:[.init(scenario:"clean",count:11014,seam:10579,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:11029,seam:10594,hits:1,touches:36,firstHit:8695),.init(scenario:"high-speed",count:7929,seam:7620,hits:2,touches:57,firstHit:3578)],continuousFlightLowerBound:95.57781133370727)
        let c=try run(BlackSunRouteData.self,root:root,drop:155.00000000000003,probeCount:10435,expectedSelection:.blackSun,frozen:[.init(scenario:"clean",count:11740,seam:11283,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:11752,seam:11295,hits:1,touches:30,firstHit:9266),.init(scenario:"high-speed",count:8109,seam:7801,hits:4,touches:449,firstHit:1817)],continuousFlightLowerBound:80.5093449173587)
        try require(a.ticks+b.ticks+c.ticks==91583,"all nine real digital source tapes")
        print("TRIPLE_NATIVE_SOURCE_PHYSICS_PASS ticks=\(a.ticks+b.ticks+c.ticks) numeric=\(a.comparisons+b.comparisons+c.comparisons) max=\(max(a.max,b.max,c.max)) productActivation=false")
        try PairChecks.main(arguments:["pair-parent",args[2],args[3],args[4]])
        print("TRIPLE_PRESERVED_PAIR_SALTGLASS_AND_LAYOUT1_PASS")
    }
}
