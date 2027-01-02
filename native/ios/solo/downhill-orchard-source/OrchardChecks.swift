import Foundation

/// Private native route-5 qualification: original geometry and commands are
/// independent of the Swift materialization. No renderer, menu or score grant.
@main enum OrchardChecks {
    struct Failure: Error, CustomStringConvertible { let description:String }
    struct Identity:Decodable {let id:String,index:Int,layout:Int,direction:Int}
    struct TableRow:Decodable {let station:Double,xBits:String,zBits:String}
    struct Probe:Decodable {let kind:String,s:Double,x:Double,road:OrchardRoadContext,point:OrchardRoadPoint,surface:OrchardRoadSurface,corridor:OrchardRoadCorridor}
    struct RenderRow:Decodable {let s:Double,center:[Float],left:[Float],right:[Float],heading:Double,bank:Double}
    struct Geometry:Decodable {let schemaVersion:Int,sourceRevision:String,sourceTree:String,ruleset:String,route:Identity,tableRows:[TableRow],probes:[Probe],renderRows:[RenderRow]}
    struct Step:Decodable {let command:PassAssistCommand,expected:GroundedRideSnapshot,world:OrchardRoadPoint}
    struct Drive:Decodable {let schema:Int,sourceRevision:String,sourceTree:String,ruleset:String,route:Identity,initial:GroundedRideSnapshot,steps:[Step]}
    static func require(_ yes:Bool,_ what:String)throws {if !yes {throw Failure(description:what)}}
    static func identity(_ r:Identity)throws {try require(r.id=="ridge5" && r.index==5 && r.layout==1 && r.direction==1,"foreign route identity")}
    static func reject(_ body:()throws->Void)throws {do{try body()}catch{return};throw Failure(description:"accepted unsupported route/vehicle/tuning")}
    struct Comparison {
        var numeric=0,maxAbsolute=0.0
        mutating func scalar(_ a:Double,_ b:Double,_ name:String,geometry:Bool)throws {
            let delta=abs(a-b),limit=geometry ? max(1e-10,abs(b)*2e-12):max(1e-7,abs(b)*2e-10)
            guard a.isFinite,b.isFinite,delta<=limit else {throw Failure(description:"\(name): native \(a) vs source \(b), delta \(delta), limit \(limit)")}
            numeric+=1; maxAbsolute=max(maxAbsolute,delta)
        }
        mutating func all(_ actual:Any,_ expected:Any,_ whereAt:String,geometry:Bool)throws {
            try OrchardChecks.require(Swift.type(of:actual)==Swift.type(of:expected),"\(whereAt) type mismatch")
            if Swift.type(of:actual)==Double.self,let a=actual as? Double,let e=expected as? Double {try scalar(a,e,whereAt,geometry:geometry);return}
            if Swift.type(of:actual)==Bool.self,let a=actual as? Bool,let e=expected as? Bool {try OrchardChecks.require(a==e,"\(whereAt) bool mismatch");return}
            if Swift.type(of:actual)==Int.self,let a=actual as? Int,let e=expected as? Int {try OrchardChecks.require(a==e,"\(whereAt) int mismatch");return}
            if Swift.type(of:actual)==String.self,let a=actual as? String,let e=expected as? String {try OrchardChecks.require(a==e,"\(whereAt) identity mismatch");return}
            let a=Mirror(reflecting:actual),e=Mirror(reflecting:expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {
                try OrchardChecks.require(a.displayStyle==e.displayStyle && a.children.count==e.children.count,"\(whereAt) optional mismatch")
                if let x=a.children.first,let y=e.children.first {try all(x.value,y.value,whereAt+".some",geometry:geometry)};return
            }
            try OrchardChecks.require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count==e.children.count,"\(whereAt) unsupported state")
            for (x,y) in zip(a.children,e.children) {try OrchardChecks.require(x.label==y.label && x.label != nil,"\(whereAt) field mismatch");try all(x.value,y.value,whereAt+"."+x.label!,geometry:geometry)}
        }
    }
    static func main()throws {
        try require(CommandLine.arguments.count==5,"usage: violet-check geometry.json drive.json rail-drive.json flight-negative.json")
        let dec=JSONDecoder(),g=try dec.decode(Geometry.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))),d=try dec.decode(Drive.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        try identity(g.route);try identity(d.route)
        let railTape=try dec.decode(Drive.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[3])));try identity(railTape.route)
        try require(railTape.schema==d.schema && railTape.sourceRevision==d.sourceRevision && railTape.sourceTree==d.sourceTree && railTape.ruleset==d.ruleset && railTape.steps.count==11387,"tight-curve independent original tape")
        try require(g.schemaVersion==1 && d.schema==1 && g.sourceRevision==OrchardPassRoute.sourceRevision && d.sourceRevision==g.sourceRevision && g.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && d.sourceTree==g.sourceTree && g.ruleset==StockPassMode.supportedRuleset && d.ruleset==g.ruleset,"exact source/ruleset")
        let mode=try StockPassMode(handling:"sport",ruleset:g.ruleset,scope:"standalone-pass",stock:true)
        let route=try OrchardPassRoute(mode:mode)
        try require(route.id=="ridge5" && route.name=="Cloud Orchard" && route.index==5 && route.layout==1 && route.direction==1 && !route.banked && !route.divided,"native Orchard identity")
        try require(g.tableRows.count==4801 && g.probes.count==10459 && g.renderRows.count==1201,"frozen oracle corpus")
        for (i,row) in g.tableRows.enumerated(){let point=try route.point(at:row.station,lateral:0);try require(row.station==Double(i)*0.5 && UInt64(row.xBits,radix:16)==point.x.bitPattern && UInt64(row.zBits,radix:16)==point.z.bitPattern,"bit-exact centreline \(i)")}
        var geom=Comparison();for v in g.probes {
            try geom.all(route.context(at:v.s),v.road,"\(v.kind) road",geometry:true)
            try geom.all(route.point(at:v.s,lateral:v.x),v.point,"\(v.kind) point",geometry:true)
            try geom.all(route.surface(at:v.s,lateral:v.x),v.surface,"\(v.kind) surface",geometry:true)
            try geom.all(route.corridor(at:v.s,lateral:v.x),v.corridor,"\(v.kind) corridor",geometry:true)
        }
        for (i,row) in g.renderRows.enumerated(){try require(row.s==Double(i)*2 && row.bank==0,"render row identity");for (x,expected) in [(0.0,row.center),(-6.4,row.left),(6.4,row.right)]{let p=try route.point(at:row.s,lateral:x);try require([Float(p.x),Float(p.y),Float(p.z)].map(\.bitPattern)==expected.map(\.bitPattern),"original Float32 row \(i)")}}
        for wrong in [-1,0,1,2,3,4,14,Int.max]{try reject{_=try OrchardPassRoute(mode:mode,index:wrong)}}
        try reject{_=try OrchardPassRoute(mode:mode,layout:2)};try reject{_=try OrchardPassRoute(mode:mode,direction:-1)};try reject{_=try route.point(at:.nan,lateral:0)}
        print("ORCHARD_NATIVE_GEOMETRY_PASS table=4801 probes=10459 renderWords=10809 numeric=\(geom.numeric) max=\(geom.maxAbsolute)")
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:g.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        var ride=try GroundedOrchardRide(vehicleID:31,configuration:cfg),replay=Comparison()
        try require(ride.routeID=="ridge5" && d.steps.count==11375,"separate actual full drive scope")
        try replay.all(ride.snapshot.ground,d.initial.ground,"initial ground",geometry:false)
        try replay.all(ride.snapshot.history,d.initial.history,"initial history",geometry:false)
        var seam:Int?,lastStation=0.0
        for (i,step) in d.steps.enumerated(){
            let result=ride.step(step.command)
            try require(result.disposition == .advanced && result.committedTick==i+1 && !result.scoringAvailable && ride.snapshot.crest==nil,"grounded-only disposition at tick \(i+1)")
            try require(step.expected.crest?.airborne==false && step.expected.crest?.airY==0 && step.expected.crest?.landings==0,"actual original remained grounded")
            try replay.all(ride.snapshot.ground,step.expected.ground,"ground tick \(i+1)",geometry:false)
            try replay.all(ride.snapshot.history,step.expected.history,"history tick \(i+1)",geometry:false)
            try replay.all(ride.worldPoint(),step.world,"world tick \(i+1)",geometry:false)
            let s=ride.snapshot.ground.motion.s;if seam==nil && s>=2400{seam=i+1};lastStation=s
        }
        try require(seam==10939 && lastStation>=2500 && ride.snapshot.history.hits==0,"full grounded source drive and seam")
        try reject{_=try GroundedOrchardRide(vehicleID:1,configuration:cfg)};try reject{_=try GroundedOrchardRide(vehicleID:31,configuration:cfg,routeIndex:4)};try reject{_=try GroundedOrchardRide(vehicleID:31,configuration:cfg,direction:-1)};try reject{_=try GroundedOrchardRide(vehicleID:31,configuration:cfg,online:true)};try reject{_=try GroundedOrchardRide(vehicleID:31,configuration:cfg,allowsPracticeFlight:true)}
        var railRide=try GroundedOrchardRide(vehicleID:31,configuration:cfg),railComparison=Comparison(),railTouches=0,railHits=0,firstHit:Int?,railSeam:Int?
        for (i,step) in railTape.steps.enumerated(){
            let tick=i+1,result=railRide.step(step.command)
            try require(result.disposition == .advanced && result.committedTick==tick && !result.scoringAvailable && railRide.snapshot.crest==nil,"tight-curve grounded disposition \(tick)")
            try railComparison.all(railRide.snapshot.ground,step.expected.ground,"tight-curve ground \(tick)",geometry:false)
            try railComparison.all(railRide.snapshot.history,step.expected.history,"tight-curve history \(tick)",geometry:false)
            try railComparison.all(railRide.worldPoint(),step.world,"tight-curve world \(tick)",geometry:false)
            if result.rail?.touched==true{railTouches+=1}
            if result.rail?.newHit==true{railHits+=1;if firstHit==nil{firstHit=tick}}
            if railRide.snapshot.ground.motion.s>=2400 && railSeam==nil{railSeam=tick}
        }
        try require(railTouches==37 && railHits==1 && firstHit==8852 && railSeam==10952 && railRide.snapshot.ground.motion.s>=2500,"actual tight-curve contact/recovery/continuous progress")
        print("ORCHARD_TIGHT_CURVE_RAIL_PASS touches=\(railTouches) hits=\(railHits) firstHit=8852 seam=10952 numeric=\(railComparison.numeric) max=\(railComparison.maxAbsolute)")
        print("ORCHARD_NATIVE_FULL_GROUNDED_DRIVE_PASS ticks=11375 station=\(lastStation) seam=10939 numeric=\(replay.numeric) max=\(replay.maxAbsolute) productActivation=false")
        let flight=try dec.decode(Drive.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[4])));try identity(flight.route)
        try require(flight.steps.count==8305 && flight.steps[320].expected.crest?.airborne==true,"actual source airborne negative")
        var refusal=try GroundedOrchardRide(vehicleID:31,configuration:cfg),flightPrefix=Comparison()
        for (i,step) in flight.steps.prefix(320).enumerated(){
            let receipt=refusal.step(step.command)
            try require(receipt.disposition == .advanced && receipt.committedTick==i+1,"flight prefix physical parity")
            try flightPrefix.all(refusal.snapshot.ground,step.expected.ground,"flight prefix ground",geometry:false)
            try flightPrefix.all(refusal.snapshot.history,step.expected.history,"flight prefix history",geometry:false)
        }
        let prior=refusal.snapshot,blocked=refusal.step(flight.steps[320].command)
        try require(blocked.disposition == .unsupportedTakeoff && blocked.attemptedTick==321 && blocked.committedTick==320 && refusal.snapshot==prior,"unsupported takeoff atomic refusal")
        let repeated=refusal.step(flight.steps[321].command);try require(repeated==blocked&&refusal.snapshot==prior,"no continuation after refusal")
        print("ORCHARD_ACTUAL_FLIGHT_NEGATIVE_PASS firstFlight=321 committed=320 atomic=true numeric=\(flightPrefix.numeric)")
    }
}
