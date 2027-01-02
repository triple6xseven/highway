import Foundation

/// Source-only qualification of exact current layout2 authored-height corridor.
/// Original physical data, no synthetic state injection or Stage activation.
@main enum SaltglassChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    struct Identity:Decodable{let id:String,index,layout,direction:Int}
    struct TableRow:Decodable{let station:Double,xBits,zBits:String}
    struct Probe:Decodable{let kind:String,s,x:Double,road:SaltglassRoadContext,point:SaltglassRoadPoint,surface:SaltglassRoadSurface,corridor:SaltglassRoadCorridor}
    struct RenderRow:Decodable{let s:Double,center,left,right:[Float],heading,bank:Double}
    struct Geometry:Decodable{let schemaVersion:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,tableRows:[TableRow],probes:[Probe],renderRows:[RenderRow]}
    struct Step:Decodable{let command:PassAssistCommand,expected:GroundedRideSnapshot,world:SaltglassRoadPoint}
    struct Summary:Decodable{
        struct Seam:Decodable{let tick:Int,station:Double}
        struct Flight:Decodable{let minSourceVertical,maxObservedSpeed,minRequiredSpeed:Double,actualAirborne:Bool}
        let scenario:String,ticks,hits,takeoffs,landings,rolled,endOver,contactTicks:Int
        let firstSeam:Seam,firstHit:Int?,station,maxSpeed:Double,flightEnvelope:Flight
        let actualSourceTwin,productActivation:Bool
    }
    struct Drive:Decodable{let schema:Int,sourceRevision,sourceTree,ruleset:String;let route:Identity,initial:GroundedRideSnapshot,steps:[Step],summary:Summary}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(description:what)}}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Fault(description:"accepted unsupported source identity/scope")}
    static func identity(_ r:Identity)throws {try require(r.id=="ridge8" && r.index==8 && r.layout==2 && r.direction==1,"foreign route identity")}
    // Arbitrary code may conform to the data protocol, but that is not
    // an admitted original source. Even identical fields must refuse.
    enum Impostor:NativeUnbankedCorridorSpec {
        static let sourceRevision=SaltglassRouteData.sourceRevision,ruleset=SaltglassRouteData.ruleset
        static let version=4,index=8,layout=2,id="ridge8",name="Saltglass Causeway"
        static let length=2400.0,halfWidth=6.4,step=0.5
        static let knots=SaltglassRouteData.knots,crests=SaltglassRouteData.crests
        static let centerlineRows=SaltglassRouteData.centerlineRows,authoredBase=SaltglassRouteData.authoredBase,authoredBands=SaltglassRouteData.authoredBands
    }
    static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==3,"usage SALTGLASS_SOURCE EMBER_PHYSICS_SOURCE")
        let root=URL(fileURLWithPath:args[1]),ember=URL(fileURLWithPath:args[2]),dec=JSONDecoder()
        let geo=try dec.decode(Geometry.self,from:Data(contentsOf:root.appendingPathComponent("geometry/oracle.json")))
        try identity(geo.route)
        try require(geo.schemaVersion==1 && geo.sourceRevision==SaltglassPassRoute.sourceRevision && geo.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && geo.ruleset==StockPassMode.supportedRuleset,"exact original identity")
        let mode=try StockPassMode(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true)
        let route=try SaltglassPassRoute(mode:mode)
        try require(route.id=="ridge8" && route.name=="Saltglass Causeway" && route.index==8 && route.layout==2 && route.direction==1 && !route.banked && !route.divided,"native exact Saltglass")
        try require(geo.tableRows.count==4801 && geo.probes.count==10396 && geo.renderRows.count==1201,"frozen source corpus")
        for (i,row) in geo.tableRows.enumerated(){let point=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==point.x.bitPattern && UInt64(row.zBits,radix:16)==point.z.bitPattern,"bit-exact centreline \(i)")}
        var geom=EmberChecks.Comparison()
        for v in geo.probes{
            try geom.all(route.context(at:v.s),v.road,"\(v.kind) road",geometry:true)
            try geom.all(route.point(at:v.s,lateral:v.x),v.point,"\(v.kind) point",geometry:true)
            try geom.all(route.surface(at:v.s,lateral:v.x),v.surface,"\(v.kind) surface",geometry:true)
            try geom.all(route.corridor(at:v.s,lateral:v.x),v.corridor,"\(v.kind) corridor",geometry:true)
            // Individual query functions must not use a different derivative
            // model than the shared joint context route solver consumes.
            try require(try route.heading(at:v.s)==route.context(at:v.s).heading && route.curvature(at:v.s)==route.context(at:v.s).curvature && route.height(at:v.s)==route.context(at:v.s).height && route.grade(at:v.s)==route.context(at:v.s).grade && route.vertical(at:v.s)==route.context(at:v.s).vertical,"scalar/context mismatch")
        }
        for (i,row) in geo.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.bank==0,"render row identity");for (x,expected) in [(0.0,row.center),(-6.4,row.left),(6.4,row.right)]{let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 row \(i)")}}
        let old=try EmberPassRoute(mode:mode)
        try require(try route.height(at:2400) == -31 && abs(old.height(at:2400)+139.2)<1e-12 && route.height(at:2400) != old.height(at:2400),"layout2 must not retain legacy 139.2m profile")
        for i in [-1,0,1,2,3,4,5,6,7,9,10,11,12,13,14,15,16,Int.max]{try reject{_=try SaltglassPassRoute(mode:mode,index:i)}}
        for layout in [0,1,3]{try reject{_=try SaltglassPassRoute(mode:mode,layout:layout)}}
        try reject{_=try SaltglassPassRoute(mode:mode,direction:-1)};try reject{_=try route.point(at:.nan,lateral:0)}
        try reject{_=try NativeUnbankedCorridorRoute<Impostor>(mode:mode)};try reject{_=try NativeUnbankedCorridorRail<Impostor>(vehicleID:31,mode:mode)}
        try reject{_=try EmberPassRoute(mode:mode,index:8,layout:2)}
        try reject{_=try SaltglassRailContact(vehicleID:31,mode:mode,layout:1)}
        try reject{_=try SaltglassRailContact(vehicleID:31,mode:mode,index:6,layout:1)}
        let selection=try NativeDownhillPracticeRoute(index:8,layout:2,direction:1)
        try require(selection == .saltglass && selection.stableID=="downhill/8/layout2/1" && selection.routeID=="ridge8" && selection.title=="Saltglass Causeway","exact common route selection")
        try reject{_=try NativeDownhillPracticeRoute(index:8,layout:1,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:6,layout:2,direction:1)}
        try reject{_=try NativeDownhillPracticeRoute(index:14,layout:2,direction:1)};try reject{_=try NativeDownhillPracticeRoute(index:15,layout:3,direction:1)}
        try require(try NativeDownhillPracticeRoute(index:6,layout:1,direction:1).stableID=="downhill/6/layout1/1","old route unchanged")
        print("SALTGLASS_NATIVE_GEOMETRY_PASS table=4801 probes=10396 renderWords=10809 numeric=\(geom.numeric) max=\(geom.maxAbsolute) drop=-31")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:geo.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        try reject{_=try GroundedSaltglassRide(vehicleID:1,configuration:cfg)};try reject{_=try GroundedSaltglassRide(vehicleID:31,configuration:cfg,layout:1)}
        try reject{_=try GroundedSaltglassRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)};try reject{_=try GroundedSaltglassRide(vehicleID:31,configuration:cfg,allowsPracticeBacking:true)}
        try reject{_=try GroundedSaltglassRide(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedUnbankedCorridorRide<Impostor>(vehicleID:31,configuration:cfg)}
        let commonRoad=try NativeGroundedRoad(selection,configuration:cfg,referenceTrig:.platform)
        var total=0,totalWords=0,allMaximum=0.0,commonComparisons=0
        for (file,count,expectedSeam,expectedHits,expectedTouches,expectedFirstHit) in [("clean.json",11027,10591,0,0,nil),("tight-rail.json",11034,10598,1,13,8717),("high-speed-no-flight.json",7927,7618,1,94,4077)] as [(String,Int,Int,Int,Int,Int?)]{
            let tape=try dec.decode(Drive.self,from:Data(contentsOf:root.appendingPathComponent(file)))
            try identity(tape.route);try require(tape.schema==1 && tape.sourceRevision==geo.sourceRevision && tape.sourceTree==geo.sourceTree && tape.ruleset==geo.ruleset && tape.steps.count==count && tape.summary.actualSourceTwin && !tape.summary.productActivation,"exact source witness")
            try require(tape.summary.hits==expectedHits && tape.summary.contactTicks==expectedTouches && tape.summary.firstHit==expectedFirstHit && tape.summary.firstSeam.tick==expectedSeam && tape.summary.takeoffs==0 && tape.summary.landings==0 && tape.summary.rolled==0 && tape.summary.endOver==0 && !tape.summary.flightEnvelope.actualAirborne,"frozen source result")
            var candidate=try GroundedSaltglassRide(vehicleID:31,configuration:cfg),unified=try NativeGroundedPracticeRide(selection,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
            var cmp=EmberChecks.Comparison(),seam:Int?,firstHit:Int?,hits=0,touches=0,peak=0.0,minVertical=0.0,maxLiftRatio=0.0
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
                try require(pt.x==world.x && pt.y==world.y && pt.z==world.z,"common route projection mismatch");commonComparisons+=1
                if r.rail?.touched==true{touches+=1};if r.rail?.newHit==true{hits+=1;if firstHit==nil{firstHit=tick}}
                if seam==nil && p.s>=2400{seam=tick};peak=max(peak,p.v)
                if let t=r.takeoff{minVertical=min(minVertical,t.departureVertical);maxLiftRatio=max(maxLiftRatio,-t.departureVertical*t.speed*t.speed/(1.08*PassSuspension.gravity))}
            }
            try require(seam==expectedSeam && hits==expectedHits && touches==expectedTouches && firstHit==expectedFirstHit && candidate.snapshot.history.hits==expectedHits && candidate.snapshot.ground.motion.s>=2500,"actual terminal")
            try require(abs(candidate.snapshot.ground.motion.s-tape.summary.station)<1e-6 && abs(peak-tape.summary.maxSpeed)<1e-6,"source final station and speed")
            try require(maxLiftRatio<1,"no invented lift from legacy profile")
            total+=count;totalWords+=cmp.numeric;allMaximum=max(allMaximum,cmp.maxAbsolute)
            print("SALTGLASS_ACTUAL_Native_GROUNDED \(file) ticks=\(count) seam=\(seam!) hits=\(hits) touches=\(touches) firstHit=\(String(describing:firstHit)) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute) maxLiftRatio=\(maxLiftRatio) minVertical=\(minVertical)")
        }
        try require(total==29988 && commonComparisons==total,"all actual grounded source drives")
        print("SALTGLASS_SOURCE_PHYSICS_PASS ticks=\(total) numeric=\(totalWords) max=\(allMaximum) unifiedEqual=\(commonComparisons) noFlight=true productActivation=false")
        // Re-run exact #83 Ember full geometry, clean/rail, true flight
        // refusal + legacy layout2/foreign scope negatives in same binary.
        try EmberChecks.main(arguments:["ember-compat",ember.appendingPathComponent("geometry/oracle.json").path,ember.appendingPathComponent("drive.json").path,ember.appendingPathComponent("rail-drive.json").path,ember.appendingPathComponent("flight-negative.json").path])
        print("LEGACY_LAYOUT1_COMPATIBILITY_PASS exact #83 Ember corpus")
    }
}
