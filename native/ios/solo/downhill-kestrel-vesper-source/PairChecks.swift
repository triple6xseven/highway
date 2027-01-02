import Foundation

/// Authored layout2 pair proof. Uses exact original fresh-start source tapes and the actual shared candidate, no injected state, no Stage/renderer admission.
@main enum PairChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    typealias Identity=SaltglassChecks.Identity
    typealias Geometry=SaltglassChecks.Geometry
    typealias Drive=SaltglassChecks.Drive
    struct FrozenRun {let scenario:String,count,seam,hits,touches:Int;let firstHit:Int?}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Fault(description:"accepted unsupported scope")}
    static func identity<Spec:NativeUnbankedCorridorSpec>(_ r:Identity,_ spec:Spec.Type)throws {try require(r.id==Spec.id && r.index==Spec.index && r.layout==2 && r.direction==1,"foreign route identity")}
    enum Impostor:NativeUnbankedCorridorSpec {
        static let sourceRevision=KestrelRouteData.sourceRevision,ruleset=KestrelRouteData.ruleset
        static let version=4,index=9,layout=2,id="ridge9",name="Kestrel Shelf"
        static let length=2400.0,halfWidth=6.4,step=0.5
        static let knots=KestrelRouteData.knots,crests=KestrelRouteData.crests
        static let centerlineRows=KestrelRouteData.centerlineRows,authoredBase=KestrelRouteData.authoredBase,authoredBands=KestrelRouteData.authoredBands
    }
    static func run<Spec:NativeUnbankedCorridorSpec>(_ spec:Spec.Type,root:URL,drop:Double,probeCount:Int,expectedSelection:NativeDownhillPracticeRoute,frozen:[FrozenRun],continuousFlightLowerBound:Double)throws -> (ticks:Int,comparisons:Int,max:Double) {
        let prefix=Spec.index==9 ? "kestrel":"vesper",dec=JSONDecoder()
        let geo=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent(prefix+"-geometry/oracle.json")))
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
        for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.bank==0,"render row identity");for (x,expected) in [(0.0,row.center),(-6.4,row.left),(6.4,row.right)]{let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 row \(i)")}}
        try require(try route.height(at:2400) == -drop && abs(EmberPassRoute(mode:mode).height(at:2400)+139.2)<1e-12 && route.height(at:2400) != SaltglassPassRoute(mode:mode).height(at:2400),"typed source elevation")
        for i in [-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,Int.max] where i != Spec.index {try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,index:i)};try reject{_=try NativeUnbankedCorridorRail<Spec>(vehicleID:31,mode:mode,index:i)}}
        for layout in [0,1,3]{try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,layout:layout)};try reject{_=try NativeUnbankedCorridorRail<Spec>(vehicleID:31,mode:mode,layout:layout)}}
        try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,direction:-1)};try reject{_=try route.point(at:.nan,lateral:0)};try reject{_=try route.point(at:10_000_001,lateral:0)};try reject{_=try NativeUnbankedCorridorRoute<Spec>(mode:mode,version:3)}
        try reject{_=try NativeUnbankedCorridorRoute<Impostor>(mode:mode)};try reject{_=try NativeUnbankedCorridorRail<Impostor>(vehicleID:31,mode:mode)}
        let selection=try NativeDownhillPracticeRoute(index:Spec.index,layout:2,direction:1)
        try require(selection == expectedSelection && selection.stableID=="downhill/\(Spec.index)/layout2/1" && selection.routeID==Spec.id && selection.title==Spec.name,"exact common selector")
        try reject{_=try NativeDownhillPracticeRoute(index:Spec.index,layout:1,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:Spec.index,layout:2,direction:-1)}
        for i in [11,12,13,14,15,16]{try reject{_=try NativeDownhillPracticeRoute(index:i,layout:2,direction:1)}}
        print("\(prefix.uppercased())_NATIVE_GEOMETRY_PASS table=4801 probes=\(probeCount) renderWords=10809 numeric=\(geom.numeric) max=\(geom.maxAbsolute) drop=-\(drop)")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:1,configuration:cfg)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,layout:1)}
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,allowsPracticeFlight:true,allowsPracticePureRoll:true)}
        try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,forecast:"rain")};try reject{_=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedUnbankedCorridorRide<Impostor>(vehicleID:31,configuration:cfg)}
        let commonRoad=try NativeGroundedRoad(selection,configuration:cfg,referenceTrig:.platform)
        var total=0,totalWords=0,allMaximum=0.0,unifiedComparisons=0
        for f in frozen {
            let file=prefix+"-"+f.scenario+".json",tape=try dec.decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent(file)))
            try identity(tape.route,spec);try require(tape.schema==1 && tape.sourceRevision==geo.sourceRevision && tape.sourceTree==geo.sourceTree && tape.ruleset==geo.ruleset && tape.steps.count==f.count && tape.summary.actualSourceTwin && !tape.summary.productActivation,"exact source tape")
            try require(tape.summary.scenario==f.scenario && tape.summary.hits==f.hits && tape.summary.contactTicks==f.touches && tape.summary.firstHit==f.firstHit && tape.summary.firstSeam.tick==f.seam && tape.summary.takeoffs==0 && tape.summary.landings==0 && tape.summary.rolled==0 && tape.summary.endOver==0 && !tape.summary.flightEnvelope.actualAirborne,"frozen original result")
            var candidate=try GroundedUnbankedCorridorRide<Spec>(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
            var cmp=EmberChecks.Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,peak=0.0,minVertical=0.0,maxLiftRatio=0.0,maxDepartureSpeed=0.0
            try cmp.all(candidate.snapshot.ground,tape.initial.ground,"initial ground",geometry:false);try cmp.all(candidate.snapshot.history,tape.initial.history,"initial history",geometry:false)
            for (i,step) in tape.steps.enumerated(){
                let tick=i+1,r=candidate.step(step.command),q=unified.step(step.command)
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
        print("\(prefix.uppercased())_SOURCE_PHYSICS_PASS ticks=\(total) numeric=\(totalWords) max=\(allMaximum) unifiedEqual=\(unifiedComparisons) noFlight=true productActivation=false")
        return(total,totalWords,allMaximum)
    }
    /// Separate retained source stress experiment. The strict comparison is unchanged. Diagnostics catch/record failures; no result from this path contributes to the qualified primary six.
    static func aggressiveDiagnostic(root:URL)throws {
        let d=try JSONDecoder().decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent("vesper-high-speed-no-flight.json")))
        try identity(d.route,VesperRouteData.self);try require(d.steps.count==7216 && d.summary.actualSourceTwin && !d.summary.productActivation && d.summary.hits==11 && d.summary.contactTicks==945 && d.summary.firstSeam.tick==6961 && d.summary.firstHit==1243 && d.summary.takeoffs==0,"frozen aggressive source")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:d.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true),selection=try NativeDownhillPracticeRoute(index:10,layout:2,direction:1)
        var ride=try GroundedVesperRide(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var compared=0,groundErrors=0,historyErrors=0,worldErrors=0,unifiedErrors=0,first:String?,maxGroundDelta=0.0,firstHit:Int?,hits=0,touches=0,seam:Int?,lastTick=0
        for (i,s) in d.steps.enumerated(){
            let tick=i+1,r=ride.step(s.command),q=unified.step(s.command)
            if r.disposition != .advanced || r.committedTick != tick || q.disposition != .advanced || q.committedTick != tick || ride.snapshot.crest != nil || r.takeoff?.wouldLiftOff != false {print("AGGRESSIVE_STOP tick=\(tick) native=\(r.disposition) committed=\(r.committedTick)");break}
            if ride.snapshot != unified.snapshot || r.rail != q.rail || r.takeoff != q.takeoff || r.preRail != q.preRail {unifiedErrors+=1}
            var cmp=EmberChecks.Comparison()
            do {try cmp.all(ride.snapshot.ground,s.expected.ground,"aggressive ground \(tick)",geometry:false)}catch{groundErrors+=1;if first==nil{first=String(describing:error)}}
            maxGroundDelta=max(maxGroundDelta,cmp.maxAbsolute)
            do {try cmp.all(ride.snapshot.history,s.expected.history,"aggressive history \(tick)",geometry:false)}catch{historyErrors+=1}
            do {try cmp.all(ride.worldPoint(),s.world,"aggressive world \(tick)",geometry:false)}catch{worldErrors+=1}
            compared+=cmp.numeric;lastTick=tick
            if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;if firstHit==nil{firstHit=tick}};if seam==nil && ride.snapshot.ground.motion.s>=2400{seam=tick}
            if tick==5521 || tick==5861 {let a=tick==5521 ? ride.snapshot.ground.force.rear.fy:ride.snapshot.ground.suspension.transfer,e=tick==5521 ? s.expected.ground.force.rear.fy:s.expected.ground.suspension.transfer;print("AGGRESSIVE_FROZEN_WITNESS tick=\(tick) path=\(tick==5521 ? "force.rear.fy":"suspension.transfer") actual=\(a) expected=\(e) delta=\(abs(a-e)) limit=\(max(1e-7,abs(e)*2e-10))")}
        }
        let strict=lastTick==d.steps.count && groundErrors==0 && historyErrors==0 && worldErrors==0 && unifiedErrors==0 && hits==d.summary.hits && touches==d.summary.contactTicks && firstHit==d.summary.firstHit && seam==d.summary.firstSeam.tick
        print("AGGRESSIVE_DIAGNOSTIC_ONLY strict=\(strict) comparableWordsBeforeFirstFieldFailures=\(compared) precedingMaximumDelta=\(maxGroundDelta) groundFailedTicks=\(groundErrors) historyFailedTicks=\(historyErrors) worldFailedTicks=\(worldErrors) unifiedFailedTicks=\(unifiedErrors) first=\(first ?? "none") lastTick=\(lastTick) hits=\(hits) touches=\(touches) seam=\(String(describing:seam)) excludedFromPrimary=true productActivation=false")
        // A platform on which every strict comparison succeeds differs from the observed Linux 6.2.3 local stress evidence; it still cannot silently admit this stress case.
    }
    static func main()throws {
        let args=CommandLine.arguments
        if args.count==3 && args[1]=="--aggressive-diagnostic" {try aggressiveDiagnostic(root:URL(fileURLWithPath:args[2]));return}
        try require(args.count==4,"usage PAIR_SOURCE SALT_SOURCE EMBER_SOURCE")
        let root=URL(fileURLWithPath:args[1])
        let k=try run(KestrelRouteData.self,root:root,drop:171.6,probeCount:10465,expectedSelection:.kestrel,frozen:[.init(scenario:"clean",count:12329,seam:11894,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:12326,seam:11891,hits:1,touches:38,firstHit:10006),.init(scenario:"high-speed-no-flight",count:7693,seam:7438,hits:12,touches:2110,firstHit:604)],continuousFlightLowerBound:60.40786637194565)
        let v=try run(VesperRouteData.self,root:root,drop:120,probeCount:10456,expectedSelection:.vesper,frozen:[.init(scenario:"clean",count:11571,seam:11136,hits:0,touches:0,firstHit:nil),.init(scenario:"tight-rail",count:11560,seam:11126,hits:1,touches:64,firstHit:9151),.init(scenario:"high-speed-conservative",count:8428,seam:8119,hits:9,touches:735,firstHit:1455)],continuousFlightLowerBound:51.54518579640958)
        try require(k.ticks+v.ticks==63907,"all six real tapes")
        print("PAIR_NATIVE_SOURCE_PHYSICS_PASS ticks=\(k.ticks+v.ticks) numeric=\(k.comparisons+v.comparisons) max=\(max(k.max,v.max)) productActivation=false")
        try SaltglassChecks.main(arguments:["saltglass-parent",args[2],args[3]])
        print("PAIR_PRESERVED_SALTGLASS_AND_LAYOUT1_PASS")
    }
}
