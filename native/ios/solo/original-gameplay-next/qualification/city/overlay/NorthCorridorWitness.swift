import Foundation
import Metal

// Exact source-captured actual Thumb commands from the previous immutable
// Linux Stage, not coordinates. On Apple they go through the same actual
// Stage callback and actual source camera as all other existing route tapes.
struct NorthCorridorTape:Decodable {
    struct Row:Decodable {
        let callback,committed,due,discarded,owner:Int
        let command:PassAssistCommand,before,state:[Double]
        let resident:[Int],airborne:Bool,hits,street,traffic:Int,groundY:Double,rampID:Int?
        let priorResident,required,warm17:[Int]?
        let recoveryWarp:Int?
    }
    let sourceRevision,sourceTree:String,physicalScope,ticks,samples:Int,sourceNoTravel:Bool,rows:[Row]
    let typedNamedTravel:String?,spawn:[Double]?,initialWarp:Int?
}
struct NorthCorridorMetalRecipe:Decodable {
    struct Frame:Decodable {
        struct Wet:Decodable {let depth,boundary:Double,worldOrigin:[Double],gates:[String:Bool]}
        let tick,owner:Int,state,prior:[Double],required,warm,resident:[Int],wet:Wet,reasons:[String]
    }
    struct Route:Decodable {
        let capturedTapeSHA256,commandTapeSHA256:String,sourceTicks,postWrapTicks:Int
        let frames:[Frame],centerEntries:[[Int]]
    }
    let schema,graph,archiveSHA256,sourceRevision,sourceTree:String
    let newCentersAcrossActualTwoTapes:[Int],routes:[String:Route],recipeNotAppleOrProductQualification:Bool
}
private struct NorthCommandTape:Decodable {
    let sourceRevision,sourceTree,sourceGraph,originalCapturedTapeSHA256:String,scope,ticks:Int,dt:Double,commands:[PassAssistCommand]
}
@MainActor struct NorthCorridorWitness {
    enum Failure:Error {case exact(String)}
    static let sourceGraph="bf7cf9fc0018bafc9cecca52790a3b8b7f9817c5d44a68883092c8039d0279e1"
    static let recipeSHA="a92d95b6dd7155e8df1013871bda28f4c37f9e8b3b19836d480ad8fa65be585e"
    static let archiveSHA="ec3f906965df0ed52d99827288da196e8bcafd3531378b4e7d1aa772dbe1413d"
    static let scopes=[8,9,26,27,44,45,99,117]
    static func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure.exact(what)}}
    static func read(_ root:URL,_ name:String,_ pin:String)throws->Data{
        let d=try Data(contentsOf:root.appendingPathComponent(name+".json"));try require(CityArchiveDigest.hex(d)==pin,"source pin "+name);return d
    }
    static func recipe(_ root:URL)throws->NorthCorridorMetalRecipe {
        let t=try JSONDecoder().decode(NorthCorridorMetalRecipe.self,from:read(root,"north-metal-recipe",recipeSHA))
        try require(t.schema=="city144-actual-two-lane-metal-witness-recipe-v1"&&t.graph==sourceGraph&&t.archiveSHA256==archiveSHA&&t.sourceRevision==CityTileGrid.sourceRevision&&t.sourceTree==CityTileGrid.sourceTree&&t.newCentersAcrossActualTwoTapes==scopes&&t.recipeNotAppleOrProductQualification&&Set(t.routes.keys)==Set(["east","west"]),"exact private source-only recipe")
        return t
    }
    static func load(_ root:URL,_ route:String,_ r:NorthCorridorMetalRecipe.Route)throws->NorthCorridorTape {
        let raw=try read(root,"north-"+route,r.capturedTapeSHA256),t=try JSONDecoder().decode(NorthCorridorTape.self,from:raw)
        let commands=try JSONDecoder().decode(NorthCommandTape.self,from:read(root,"north-"+route+"-commands",r.commandTapeSHA256))
        try require(t.sourceRevision==CityTileGrid.sourceRevision&&t.sourceTree==CityTileGrid.sourceTree&&t.physicalScope==144&&t.rows.count==t.ticks&&t.ticks==r.sourceTicks&&t.samples==t.ticks&&t.rows.allSatisfy{$0.committed==1&&$0.due==1&&$0.discarded==0},"actual committed prior capture")
        try require(commands.sourceRevision==t.sourceRevision&&commands.sourceTree==t.sourceTree&&commands.sourceGraph==sourceGraph&&commands.originalCapturedTapeSHA256==r.capturedTapeSHA256&&commands.scope==144&&commands.ticks==t.ticks&&commands.dt==TickClock.stepSeconds&&commands.commands==t.rows.map(\.command),"exact independent captured command recipe")
        if route=="east"{try require(t.sourceNoTravel&&t.typedNamedTravel==nil&&t.ticks==10500&&r.frames.count==100&&r.postWrapTicks==279,"exact east proof")}
        else{try require(!t.sourceNoTravel&&t.typedNamedTravel=="vault"&&t.spawn==[0,-684,0]&&t.initialWarp==1&&t.ticks==3600&&r.frames.count==46&&r.postWrapTicks==202,"exact west typed proof")}
        try require(Set(r.frames.map(\.tick)).count==r.frames.count&&r.frames.map(\.tick)==r.frames.map(\.tick).sorted()&&r.frames.allSatisfy{(1...t.ticks).contains($0.tick)&&$0.owner==t.rows[$0.tick-1].owner&&$0.state==t.rows[$0.tick-1].state&&$0.prior==t.rows[$0.tick-1].before&&$0.resident==t.rows[$0.tick-1].resident},"selected real committed recipe frames")
        return t
    }
    static func body(_ s:CitySessionSnapshot)->[Double]{
        let p=s.pose,b=p.body
        return [b.x,b.z,b.altitude,b.azimuth,b.v,p.s,b.mx,b.mz,p.yawRate,p.heading,p.slip]
    }
    static func checkValues(_ a:[Double],_ b:[Double],_ label:String,maxResidual:inout Double,words:inout Int,exact:inout Int)throws {
        try require(a.count==b.count,"body ABI "+label)
        for (x,y) in zip(a,b){let e=abs(x-y);try require(e.isFinite&&e<=max(2e-10,abs(y)*2e-12),"actual numeric "+label+" residual "+String(e));maxResidual=max(maxResidual,e);words+=1;if x==y{exact+=1}}
    }
    static func halo(_ x:Double,_ z:Double,_ radius:Double)throws->[Int]{
        var ids=Set<Int>();for dx in [-radius,radius]{for dz in [-radius,radius]{ids.insert(try CityTileGrid.owner(x+dx,z+dz))}};return ids.sorted()
    }
    static func checkStep(_ row:NorthCorridorTape.Row,prior:CityStageReadout,actual:CityStageAdvance,session:CityHeliosProductSession,scope:CityHeliosAdmission.Scope,expectedWarp:Int,maxResidual:inout Double,words:inout Int,exact:inout Int)throws {
        let s=actual.readout.snapshot,p=s.pose,b=p.body,ids=actual.readout.physicsTileIDs
        try checkValues(Array(body(prior.snapshot).prefix(6)),row.before,"prior \(row.callback)",maxResidual:&maxResidual,words:&words,exact:&exact)
        try checkValues(body(s),row.state,"committed \(row.callback)",maxResidual:&maxResidual,words:&words,exact:&exact)
        try checkValues([s.ground.y],[row.groundY],"floor \(row.callback)",maxResidual:&maxResidual,words:&words,exact:&exact)
        let q=prior.snapshot.pose.body,needed=try halo(q.x,q.z,9),warm=try halo(q.x,q.z,17)
        if let source=row.required{try require(source==needed,"exact source needed footprint")}
        if let source=row.warm17{try require(source==warm,"exact original warm footprint")}
        if let source=row.priorResident{try require(source==prior.physicsTileIDs,"exact actual prior resident")}
        let expected=try CityHeliosAdmission.wanted(x:q.x,z:q.z,current:prior.physicsTileIDs,scope:scope)
        guard let w=session.matchedStageCollisionWitness else{throw Failure.exact("missing actual matched witness")}
        try require(actual.due==1&&actual.committed==1&&actual.discarded==0&&actual.readout.phase == .running&&s.ticks==row.callback&&row.committed==1
                    && (try CityTileGrid.owner(b.x,b.z))==row.owner&&row.resident==ids&&expected==ids&&Set(needed).isSubset(of:Set(ids))&&ids.count<=4
                    && w.heightIDs==ids&&w.collisionIDs==ids&&w.heightStoreInternalIDs.isEmpty&&w.collisionStoreInternalIDs.isEmpty
                    && b.airborne==row.airborne&&s.wallHistory.gameHits==row.hits&&s.streetHistory.total==row.street&&s.trafficHistory?.destroyed==row.traffic
                    && s.ground.rampID==row.rampID&&s.ground.kind == .terrain&&s.recoveryWarp==expectedWarp && !p.reverse,
                    "actual exact original state/event/resident row \(row.callback)")
    }
    static func checkFrame(_ expected:NorthCorridorMetalRecipe.Frame,source:CityAsterionScenePacket,env:CityOriginalReefEnvironment)throws {
        let f=source.source,s=f.sourceReadout.snapshot,b=s.pose.body
        try require(f.tick==expected.tick&&env.tick==expected.tick&&f.palette.owner==expected.owner&&env.owner==expected.owner&&f.sourceReadout.physicsTileIDs==expected.resident&&env.matches(f) && !f.productionAvailable,"exact source frame and current physics")
        var residual=0.0,words=0,exact=0
        try checkValues(body(s),expected.state,"frame",maxResidual:&residual,words:&words,exact:&exact)
        try checkValues([env.rawDepth,env.signedDistance],[expected.wet.depth,expected.wet.boundary],"source reef",maxResidual:&residual,words:&words,exact:&exact)
        let gates=["shoalOuter":env.shoalOuter,"gardenParticulate":env.reef,"seabed":env.rawDepth>0.006,"fauna":env.fauna,"pressureWall":env.pressureWall,"fullDepth":env.rawDepth==1]
        try require(gates==expected.wet.gates,"original actual wet frame gate")
        let placement=try CityReefBoundaryPlacement.source(x:b.x,z:b.z)
        if let o=placement.origin{
            try checkValues([o.x,o.z],expected.wet.worldOrigin,"actual barrier image",maxResidual:&residual,words:&words,exact:&exact)
        }else{try require(!env.pressureWall,"no fictitious reef barrier at wrap")}
    }
    static func negativeRoutes(_ root:URL,tapes:URL,legacy:CityStageAssets)throws->[[String:Any]] {
        let definitions:[(String,String,CityExpandedWorldDomain,[Int],Int)]=[
            ("north-east-136-refusal","6430e62ec592d4a07eee4aa4ba236fa7a8b21fbd6b22a5bad484ddf36d2955d7",.observed136,[117],3076),
            ("north-east-137-refusal","dd8184b80771c98e63204c5f76ae63a5ffd0bc76087f63e0d8e5f4f8d7d86d5a",.observedNorthReef137,[99],4086),
            ("north-west-137-refusal","836f19885d53367d3a9d09bd971125441b3b7e72316db370219148b8f9074a01",.observedNorthReef137,[44,45],291)]
        var result=[[String:Any]]()
        let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        for (name,pin,domain,missing,stop) in definitions{
            let tape=try JSONDecoder().decode(NorthCorridorTape.self,from:read(tapes,name,pin))
            try require(tape.sourceRevision==CityTileGrid.sourceRevision&&tape.sourceTree==CityTileGrid.sourceTree&&tape.physicalScope==domain.tileIDs.count&&tape.ticks==stop-1&&tape.rows.count==stop&&tape.rows.last?.committed==0,"authentic old refused tape")
            let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
            guard let receipt=physical.matchedCollisionReceipt else{throw Failure.exact("missing matched negative")}
            let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:receipt),scope=try CityHeliosAdmission.Scope(archive:archive)
            let storage=domain == .observed136
            try require(archive.tileIDs==domain.tileIDs&&archive.staticCount==(storage ? 458:465)&&archive.streetCount==(storage ? 4549:4563),"actual exact old physical inventory")
            if storage {try require(physical.terrain.isEmpty&&receipt.fullWorldMetadata?.prior136Owners==domain.tileIDs,"actual compact full324 storage selected for unchanged136 only")}
            else{try require(receipt.fullWorldMetadata==nil&&CityArchiveDigest.hex(physical.terrain)=="9fdcd174b9b30278de738b207f48bfce0b107323e50cb9436480f9f3ed292338","actual137 source archive, not fake full-world grant")}
            if !storage{
                do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy,physical:physical,domain:domain);throw Failure.exact("old137 private scope entered product")}
                catch CityHeliosProductSession.Failure.invalidStage {}
            }
            let session=try CityHeliosProductSession.qualifyAggregateNorthNegative(legacy,physical:physical,domain:domain),owner=session.physicalOwnerForHost
            guard let handlers=session.handlers(),session.confirmAttachment(true)else{throw Failure.exact("actual negative owner attachment")}
            session.setFocused(true);session.certifyLayout(true)
            let warp=tape.sourceNoTravel ? 0:1
            if !tape.sourceNoTravel{
                try require(tape.typedNamedTravel=="vault"&&session.namedTravelStops().contains(.vault),"actual old typed Vault")
                let a=try session.travelNamedStop(.vault),b=a.snapshot.pose.body
                try require([b.x,b.z,b.azimuth,b.altitude,b.v]==[0,-684,0,0,0]&&a.physicsTileIDs==[62,63]&&a.snapshot.recoveryWarp==1,"actual old Vault arrival")
            }
            let run=try session.resume()
            try require(session.advanceAggregateWet(seconds:0,run:run,raw:neutral)?.committed==0 && !session.presentationAvailable,"actual old baseline")
            var residual=0.0,words=0,exact=0
            for row in tape.rows{
                let before=session.readout
                guard let step=session.advanceAggregateWet(seconds:TickClock.stepSeconds,run:run,raw:row.command)else{throw Failure.exact("actual negative route callback missing")}
                if row.committed==1{
                    try checkStep(row,prior:before,actual:step,session:session,scope:scope,expectedWarp:warp,maxResidual:&residual,words:&words,exact:&exact)
                }else{
                    guard let e=session.routeStopEvidence,let fp=e.footprint else{throw Failure.exact("missing actual route refusal")}
                    let b=before.snapshot.pose.body
                    try checkValues(Array(body(before.snapshot).prefix(6)),row.before,"actual negative prior",maxResidual:&residual,words:&words,exact:&exact)
                    try require(row.callback==stop&&step.due==1&&step.committed==0&&step.discarded==1&&step.readout.snapshot==before.snapshot&&step.readout.physicsTileIDs==before.physicsTileIDs,"actual old refusal batch unchanged "+name)
                    try require(e.stage == .admission&&e.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&e.committedTick==stop-1&&fp.missing==missing&&fp.required==(try halo(b.x,b.z,9))&&fp.resident==row.resident&&fp.representable,"actual exact prior physical refusal "+name+" "+String(describing:e))
                    try require(session.activeRun==nil&&handlers.currentLease()==nil&&session.physicalOwnerForHost==owner && !session.presentationAvailable,"actual old adapter input/run atomic retirement "+name)
                    try require(session.advanceAggregateWet(seconds:0,run:run,raw:neutral)==nil,"old run cannot resume after actual refusal")
                    let evidence=try JSONSerialization.jsonObject(with:JSONEncoder().encode(e))
                    result.append(["route":name,"tapeSHA":pin,"physicalScope":domain.tileIDs.count,"old136CompactStorage":storage,"refusedCallback":stop,"committedTicks":stop-1,"expectedMissing":missing,"evidence":evidence,"prior":row.before,"resident":row.resident,"sameOwner":true,"snapshotUnchanged":true,"inputRetired":true,"staleRunRefused":true,"bodyWords":words,"exactWords":exact,"maxResidual":residual])
                }
            }
            try session.retire();try require(session.readout.physicsHeightBytes==0,"actual negative cache retired")
            print("NORTH_ACTUAL_PRIOR_REFUSAL",name,stop,missing,"storage136",storage)
        }
        try require(result.count==3,"all actual prior negatives")
        return result
    }
    static func pearl(archive:CityTileArchive,tapes:URL)throws->[String:Any]{
        let oracle=try read(tapes,"north-pearl-oracle","3b72c9f5f60c91087e2c74a70d7175f7435e579d6abfd6e99dc0b087f0fd4a63");var count=0
        func require(_ yes:Bool,_ what:String)throws{count+=1;if !yes{throw Failure.exact(what)}}
        var maxResidual=0.0,negative=0,joined=0,occupancyCount=0
        func same(_ a:Double,_ b:Double,_ what:String)throws{let r=abs(a-b);maxResidual=max(maxResidual,r);try require(r<=2e-12,what+" residual=\(r)")}
        let data=try JSONSerialization.jsonObject(with:oracle) as! [String:Any]
        let contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin()
        guard let w=try contact.admit([45],lease:lease),let seal=archive.scope.extraSeal else{throw Failure.exact("genuine matched Pearl owner unavailable")}
        let support=try CityVehicleSupportOwner(archive:archive,capacity:4),supportLease=support.begin()
        guard try support.admit([45],lease:supportLease) != nil else{throw Failure.exact("genuine source support window unavailable")}
        let elevation:(Double,Double)throws->Double={try w.baseHeight(x:$0,z:$1)}
        for id in CityPearlCorridorSource.railIDs{
            guard let slab=archive.staticCollider(id)else{throw Failure.exact("missing retained source rotated collider")}
            try require(CityPearlCorridorSource.isRetainedRail(slab) && seal.retainsUnqualifiedPearlRail(slab) &&
                        seal.observedLocalStatic(slab,owner:45) && !seal.qualifiedGroundedFace(slab,owner:45),"exact source rail shape with no response permission")
        }
        for r in data["mouth"] as! [[Double]]{
            try same(CityPearlCorridorSource.mouthHeight(station:r[0],x:r[1],elevation:elevation),r[2],"actual source mouth height")
        }
        func n(_ a:Any)->Double{(a as! NSNumber).doubleValue}
        for r in data["joins"] as! [[Any]]{
            let expected=r[8] as! Bool,actual=try support.refusesPearlRidgeEntry(x:n(r[0]),z:n(r[1]),oldZ:n(r[2]),altitude:n(r[3]),mx:n(r[4]),mz:n(r[5]),airborne:r[6] as! Bool,airY:n(r[7]),lease:supportLease)
            try require(actual==expected,"exact original enterRoad refusal predicate");if actual{joined+=1}
        }
        for r in data["rails"] as! [[Any]]{
            let id=Int(n(r[0])),x=n(r[1]),z=n(r[2]),top=n(r[3]),expected=n(r[5])
            let slab=archive.staticCollider(id)!
            try same(CityPearlCorridorSource.railTop(slab,x:x,z:z,elevation:elevation),top,"genuine rotated source rail top")
            let selected=r[6] as? NSNumber
            if let selected,CityPearlCorridorSource.railIDs.contains(selected.intValue){
                do{_=try contact.floor(x:x,z:z,altitude:top,lease:lease);throw Failure.exact("unqualified genuine source rail became live floor")}
                catch CityContactError.unsupportedScope{negative+=1;count+=1}
            }else{
                let actual=try contact.floor(x:x,z:z,altitude:top,lease:lease)
                try same(actual.y,expected,"same source floor outside actual rail interaction")
                try require(actual.kind == .terrain,"ordinary source floor unchanged")
            }
        }
        for r in data["occupancy"] as! [[Any]]{
            let actual=try contact.insideSolid(x:n(r[0]),y:n(r[1]),z:n(r[2]),margin:n(r[3]),lease:lease)
            try require(actual==r[4] as! Bool,"actual rotated source occupancy") ;if actual{occupancyCount+=1}
        }
        for r in data["curbs"] as! [[Double]]{try same(support.curbHeight(x:r[0],z:r[1],lease:supportLease),r[2],"exact source Pearl directional curb")}
        try require(negative==36 && joined==130 && occupancyCount>0,"real unsupported rail support/join and real solid occupancy")
        try require(contact.retire(lease) && support.retire(supportLease),"same actual test lease retirement")
        print("PEARL_SOURCE_GEOMETRY mouth=143 joins=2688 actualJoinRefusals=\(joined) rails=60 actualFloorRefusals=\(negative) occupancy=360 solids=\(occupancyCount) sourceCurbs=168 maxResidual=\(maxResidual)")
        return ["actualOwner":45,"sourceOracleSHA":"3b72c9f5f60c91087e2c74a70d7175f7435e579d6abfd6e99dc0b087f0fd4a63","mouthSamples":143,"joinSamples":2688,"actualJoinRefusals":joined,"railSamples":60,"actualFloorRefusals":negative,"occupancySamples":360,"solidSamples":occupancyCount,"curbSamples":168,"maxResidual":maxResidual,"checks":count,"actualLeaseRetired":true,"ridgeGameplayGranted":false]
    }
}
