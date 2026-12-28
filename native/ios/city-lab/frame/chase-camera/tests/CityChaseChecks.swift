import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
private struct Oracle:Decodable {
    struct Ray:Decodable {let x,z,sn,cs,y,rise,length:Double
        var value:CityChaseRay {.init(x:x,z:z,sn:sn,cs:cs,y:y,rise:rise,length:length)} }
    struct Query:Decodable {let ray:Ray,midpointTile:Int,nearby,limits:[Int],allowed:Double}
    struct Sample:Decodable {let tick:Int,dt:Double,reset:Bool,width,height:Int,permitted:Bool,eye,target:[Double],fov,boom,squeezed,terrainHeight,bearing,base:Double,calls:[Query],view,projection,clip:[Double]}
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Sample],commands:[PassAssistCommand]}
    struct Coverage:Decodable {let total,occluded,secondCount,terrainClamp,reverse,refused,resizeCount:Int}
    struct Stats:Decodable {let shortened,rail,zero:Int}
    let pin,tree:String,pins:[String:String],stats:Stats,rays:[Query],traces:[Trace],coverage:Coverage
}
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Fail(why)}}
private func digest(_ bytes:Data)throws->String {
    #if canImport(CryptoKit)
    return SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()
    #else
    let file=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try bytes.write(to:file);defer{try? FileManager.default.removeItem(at:file)}
    let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.arguments=[file.path];p.standardOutput=out
    try p.run();let data=out.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit()
    guard p.terminationStatus==0,let digest=String(data:data,encoding:.utf8)?.split(separator:" ").first else{throw Fail("host SHA")};return String(digest)
    #endif
}
private struct Counts {
    var rays=0,samples=0,steps=0,shortened=0,rail=0,zero=0,cameraOcclusion=0,second=0,reverse=0,resizes=0,maxRay=0.0,maxCamera=0.0,maxMatrix=0.0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,matrix:Bool=false)throws {
        try require(got.count==want.count,label+" dimensions")
        for (a,b) in zip(got,want){let d=abs(a-b);if matrix{maxMatrix=max(maxMatrix,d)}else{maxCamera=max(maxCamera,d)};try require(a.isFinite&&d<2e-8,"\(label) source \(a) vs \(b), error \(d)")}
    }
    mutating func ray(_ got:CityChaseRayReceipt,_ source:Oracle.Query)throws {
        try require(got.midpointTile==source.midpointTile&&got.nearby==source.nearby&&got.limits==source.limits,"actual source midpoint/static first-hit order \(got.midpointTile) \(got.nearby) \(got.limits) versus \(source.midpointTile) \(source.nearby) \(source.limits)")
        let d=abs(got.allowed-source.allowed);maxRay=max(maxRay,d);try require(d<2e-9,"actual source boom ray \(d)")
        try numbers([got.ray.x,got.ray.z,got.ray.sn,got.ray.cs,got.ray.y,got.ray.rise,got.ray.length],[source.ray.x,source.ray.z,source.ray.sn,source.ray.cs,source.ray.y,source.ray.rise,source.ray.length],"actual source boom input")
    }
    mutating func camera(_ got:CityChaseFrame,_ source:Oracle.Sample,_ label:String)throws {
        try require(got.width==source.width&&got.height==source.height&&got.view.fov==source.fov&&got.view.near==0.23&&got.view.far==915,"original dimensions/FOV/clip planes")
        try numbers([got.view.eye.x,got.view.eye.y,got.view.eye.z,got.view.target.x,got.view.target.y,got.view.target.z,got.boom,got.squeezed,got.terrainHeight,got.pose.sceneBearing,got.pose.verticalBase],source.eye+source.target+[source.boom,source.squeezed,source.terrainHeight,source.bearing,source.base],label+" eye/target/boom")
        func flat(_ a:[SIMD4<Double>])->[Double]{a.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
        try numbers(flat(got.view.view),source.view,label+" actual Three lookAt",matrix:true)
        try numbers(flat(got.view.projection),source.projection,label+" actual Three perspective Metal clip",matrix:true)
        try numbers(flat(got.view.clip),source.clip,label+" actual Three view projection",matrix:true)
        try require(got.view.metalClip.count==4,"native Metal column ABI")
        let calls=[Optional(got.first),got.second].compactMap{$0};try require(calls.count==source.calls.count,"original squeeze second ray")
        for (a,b) in zip(calls,source.calls){try ray(a,b)}
        if calls[0].allowed<calls[0].ray.length{cameraOcclusion+=1};if calls.count==2{second+=1};if got.pose.snapshot.pose.reverse{reverse+=1};samples+=1
    }
}
@main enum CityChaseChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==3,"source world/archive + source Chase oracle")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:a[1])),archive=try CityTileArchive(data:bytes),f=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(f.pin==CityTileGrid.sourceRevision&&f.tree==CityTileGrid.sourceTree&&f.pins.count==4,"exact original source receipt")
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin(),window=try cache.admit(CityTileGrid.scopeIDs,lease:lease)!
        var hashCalls=0
        func open(_ a:CityTileArchive,_ c:CityTileCache,_ w:CityTileWindow)throws->CityChaseWorld {
            #if canImport(CryptoKit)
            return try CityChaseWorld.open(archive:a,cache:c,window:w)
            #else
            return try CityChaseWorld.openForHost(archive:a,cache:c,window:w){d in hashCalls+=1;return try digest(d)}
            #endif
        }
        let world=try open(archive,cache,window),metrics=cache.metrics,initialHashes=hashCalls
        try require(world.accepted&&cache.residentHeightBytes==4*CityTileGrid.tileBytes,"borrow exact existing world cache")
        var counts=Counts();let rails=Set([1330,1331,1336,1337])
        for q in f.rays {
            let r=try world.boom(q.ray.value);try counts.ray(r,q);counts.rays+=1
            if r.allowed<r.ray.length{counts.shortened+=1;if r.allowed==0{counts.zero+=1};if r.limits.contains(where:rails.contains){counts.rail+=1}}
        }
        try require(counts.rays==f.rays.count&&counts.shortened==f.stats.shortened&&counts.rail==f.stats.rail&&counts.zero==f.stats.zero&&counts.rail>0,"actual original static/rotated rail clearance cases")
        var refused=0,missing:Oracle.Trace?,missingTick:Int?
        for trace in f.traces {
            let owner=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),token=owner.lease,binding=try CityVehiclePoseBinding(session:owner,lease:token),camera=try CityChaseCamera(binding:binding,world:world)
            var previous:CityChaseFrame?
            for row in trace.rows {
                while owner.snapshot.ticks<row.tick{_=try owner.step(trace.commands[owner.snapshot.ticks],lease:token);counts.steps+=1}
                let frozen=owner.snapshot,history=try owner.wheelHistory(lease:token),p=frozen.pose.body
                if missing==nil,(try CityTileGrid.owner(p.x,p.z)) != (try CityTileGrid.owner(row.eye[0],row.eye[2])){missing=trace;missingTick=row.tick}
                var callback=0
                let next:CityChaseFrame?
                do{next=try camera.sample(displaySeconds:row.dt,resetView:row.reset,width:row.width,height:row.height){dt,reset in
                    callback+=1;try require(dt==row.dt&&reset==row.reset,"same explicit source pose presentation sample timing")
                    return try binding.sample(frozen,lease:token,displaySeconds:dt,resetView:reset)
                }}catch CityChaseError.unavailableTile where !row.permitted {refused+=1;break}
                guard let next,row.permitted else{throw Fail("unexpected camera refusal/admission \(trace.name)/\(row.tick)")}
                if let previous{try require(try camera.withAccepted(previous){_ in true}==nil,"old pose/boom/view generation cannot draw")
                    if previous.width != next.width||previous.height != next.height{counts.resizes+=1}
                }
                try counts.camera(next,row,"\(trace.name)/\(row.tick)")
                try require(callback==1&&owner.snapshot==frozen&&history==(try owner.wheelHistory(lease:token)),"exact one presentation callback; no physical step or history mutation")
                for _ in 0..<2 {try require(try camera.withAccepted(next){$0.view.eye==next.view.eye&&$0.boom==next.boom}==true,"repeated accepted read never advances camera")}
                previous=next
            }
            try camera.retire()
            if let previous{try require(try camera.withAccepted(previous){_ in true}==nil,"retired camera token")}
        }
        try require(counts.samples==f.coverage.total&&counts.cameraOcclusion==f.coverage.occluded&&counts.second==f.coverage.secondCount&&counts.reverse==f.coverage.reverse&&counts.resizes==f.coverage.resizeCount&&refused==f.coverage.refused,"all actual trajectory/resize/reverse/occlusion receipts")
        try require(cache.metrics==metrics&&hashCalls==initialHashes,"no duplicate cache decode/residency or per-frame hashing")
        // Missing neighbouring tile despite an admitted actual physics pose.
        guard let trace=missing,let tick=missingTick else{throw Fail("source fixture must cross camera owner seam")}
        let owner=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),token=owner.lease,binding=try CityVehiclePoseBinding(session:owner,lease:token)
        while owner.snapshot.ticks<tick{_=try owner.step(trace.commands[owner.snapshot.ticks],lease:token)}
        let current=owner.snapshot,p=current.pose.body,id=try CityTileGrid.owner(p.x,p.z)
        let partialWindow=try cache.admit([id],lease:lease)!,partial=try open(archive,cache,partialWindow),camera=try CityChaseCamera(binding:binding,world:partial)
        let row=trace.rows.first(where:{$0.tick==tick})!;var calls=0
        func sample(_ reset:Bool,_ w:Int=896,_ h:Int=414,_ dt:Double=0,_ mode:CityChaseMode = .stockReducedNoOptics)throws->CityChaseFrame? {
            try camera.sample(displaySeconds:dt,resetView:reset,width:w,height:h,mode:mode){dt,reset in calls+=1;return try binding.sample(owner.snapshot,lease:token,displaySeconds:dt,resetView:reset)}
        }
        func reject(_ reason:String,_ error:CityChaseError,_ body:()throws->Void)throws {
            do{try body()}catch let e as CityChaseError where e==error{return};throw Fail("unexpected admission: "+reason)
        }
        try reject("first view must be source cut",.resetRequired){_=try sample(false)}
        try reject("other camera mode",.unsupportedMode){_=try sample(true,896,414,0,.wideFisheye)}
        try reject("unsupported dimension",.invalidView){_=try sample(true,1,1)}
        try reject("invalid display dt",.invalidView){_=try sample(true,896,414,Double.nan)}
        try require(calls==0,"invalid requested view refused before pose sample")
        // Recreate the actual source frame's heading (reset branch may be
        // slightly different from damped source; choose a decisive owner).
        try reject("camera leaves admitted owner",.unavailableTile){_=try sample(true,row.width,row.height)}
        try require(calls==1&&owner.snapshot==current,"failed clearance only touched presentation")
        try require(!world.accepted,"retired old immutable window invalid")
        try reject("old world ray",.staleWorld){_=try world.boom(f.rays[0].ray.value)}
        let restoredWindow=try cache.admit(CityTileGrid.scopeIDs,lease:lease)!,restored=try open(archive,cache,restoredWindow)
        try camera.replaceWorld(restored)
        try reject("lost interval needs actual view reset",.resetRequired){_=try sample(false)}
        guard let good=try sample(true,row.width,row.height)else{throw Fail("new admitted camera after actual cut")}
        try reject("same pose cannot sample boom twice",.duplicateSample){_=try camera.sample(displaySeconds:0,resetView:false,width:row.width,height:row.height){_,_ in good.pose}}
        try require(try camera.withAccepted(good){_ in true}==true,"duplicate refused without changing camera receipt")
        // Failure before pose sampling leaves the good camera intact; a
        // failure AFTER an actual new pose invalidates and requires a cut.
        do{_=try camera.sample(displaySeconds:0,resetView:false,width:row.width,height:row.height){_,_ in throw Fail("before pose")};throw Fail("callback error ignored")}
        catch let e as Fail where e.description=="before pose"{}
        try require(try camera.withAccepted(good){_ in true}==true,"early callback refusal leaves current camera")
        do{_=try camera.sample(displaySeconds:0,resetView:false,width:row.width,height:row.height){dt,reset in
            _=try binding.sample(owner.snapshot,lease:token,displaySeconds:dt,resetView:reset);throw Fail("after pose")};throw Fail("callback error ignored")}
        catch let e as Fail where e.description=="after pose"{}
        try require(try camera.withAccepted(good){_ in true}==nil,"late callback refusal invalidates old camera")
        try reject("late callback cut required",.resetRequired){_=try sample(false)}
        guard let recovered=try sample(true,row.width,row.height)else{throw Fail("callback cut recovery")}
        try camera.invalidateFrame();try require(try camera.withAccepted(recovered){_ in true}==nil,"same-tick stage epoch invalidation")
        try reject("stale pose after actual external invalidation",.stalePose){try binding.invalidateFrame();_=try camera.sample(displaySeconds:0,resetView:false,width:row.width,height:row.height){_,_ in recovered.pose}}
        let separate=try CityTileCache(archive:archive,capacity:4),otherLease=separate.begin(),otherWindow=try separate.admit(CityTileGrid.scopeIDs,lease:otherLease)!,otherWorld=try open(archive,separate,otherWindow)
        try reject("foreign world cache",.staleWorld){try camera.replaceWorld(otherWorld)}
        try reject("foreign cached window",.staleWorld){_=try open(archive,separate,restoredWindow)}
        // Same structurally valid original archive with altered interior
        // terrain or bounds is not an authenticated camera world receipt.
        func changed(_ transform:(inout [String:Any])->Void)throws->CityTileArchive {
            var object=try JSONSerialization.jsonObject(with:bytes) as! [String:Any];transform(&object)
            return try CityTileArchive(data:JSONSerialization.data(withJSONObject:object))
        }
        let badHeight=try changed {o in
            var tiles=o["tiles"] as! [[String:Any]],data=Data(base64Encoded:tiles[0]["heights"] as! String)!
            data[(20*41+20)*4]^=1;tiles[0]["heights"]=data.base64EncodedString();o["tiles"]=tiles
        }
        let badWall=try changed{o in
            var records=o["staticRecords"] as! [[String:Any]];let y=(records[0]["y"] as! Double)+0.001,h=records[0]["h"] as! Double
            records[0]["y"]=y;records[0]["top"]=y+h;o["staticRecords"]=records
        }
        for bad in [badHeight,badWall]{let cc=try CityTileCache(archive:bad,capacity:4),l=cc.begin(),w=try cc.admit(CityTileGrid.scopeIDs,lease:l)!
            try reject("mutated actual source camera world",.invalidWorld){_=try open(bad,cc,w)}
        }
        print("CITY_CHASE_HOST_PASS sourceSteps=\(counts.steps) cameraSamples=\(counts.samples) actualOccluded=\(counts.cameraOcclusion) secondBoom=\(counts.second) reverseSamples=\(counts.reverse) resizes=\(counts.resizes) sourceRays=\(counts.rays) shortened=\(counts.shortened) rail=\(counts.rail) zero=\(counts.zero) maxRay=\(counts.maxRay) maxCamera=\(counts.maxCamera) maxMatrix=\(counts.maxMatrix) hostHashesAtInit=\(initialHashes) noPerFrameHashOrDecode=true; actual source reduced Chase bounded lane, no Apple/app claim")
    }
}
