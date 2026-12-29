import Foundation
#if HIGHWAY_X30_QA_METAL
import Metal
#endif

private struct SceneFault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw SceneFault(what)}}
private func require<T>(_ object:T?,_ what:String)throws->T {guard let o=object else{throw SceneFault(what)};return o}
struct X30PerspectiveFixture:Decodable {
    struct State:Decodable {let ticks,warp,owner,destroyed:Int,time,x,z:Double}
    struct Traffic:Decodable {let id:Int,truck:Bool,words:[UInt32]?}
    struct Street:Decodable {let id:Int,batch:String,matrix,palette,event:[UInt32]}
    let pin,tree,corpusSHA256:String,start:CitySessionStart,state:State
    let eye:[Double],planes:[[Double]],clip,view,projection:[Double]
    let width,height:Int,reach:Double,eco,reduced,quiet:Bool
    let bins:[[[UInt32]]],streetRows:[Street],trafficRows:[Traffic]
    static func load(_ file:URL)throws->Self {
        let bytes=try Data(contentsOf:file)
        try need(CityArchiveDigest.hex(bytes)=="a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257","wrong exact original perspective witness")
        let s=try JSONDecoder().decode(Self.self,from:bytes)
        try need(s.pin==CityTileGrid.sourceRevision&&s.tree==CityTileGrid.sourceTree&&s.corpusSHA256=="6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33"&&s.start == .orbital,"wrong source/corpus")
        return s
    }
    func columns(_ words:[Double])->[SIMD4<Double>] {
        precondition(words.count==16)
        return stride(from:0,to:16,by:4).map{.init(words[$0],words[$0+1],words[$0+2],words[$0+3])}
    }
    func input(_ snapshot:CitySessionSnapshot)throws->CityTerrainVisualInput {
        let p=snapshot.pose
        try need(snapshot.ticks==state.ticks&&snapshot.recoveryWarp==state.warp&&p.time==state.time
            && snapshot.trafficHistory?.destroyed==state.destroyed
            && p.body.x==state.x&&p.body.z==state.z && CityTileGrid.owner(p.body.x,p.body.z)==state.owner,"physical source state")
        return .init(x:p.body.x,z:p.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:state.ticks)
    }
    func material()throws->CityStockTerrainUniforms {
        // Explicit fixed clear-material ABI probe. Original geometry, frustum,
        // placement and meshes are independently source-qualified; this
        // does not claim stock full-scene lighting or source Chase parity.
        var lanes=[[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[Float(eye[0]),Float(eye[1]),Float(eye[2]),0]
        lanes[1]=[0.07,0.1,0.17,0];lanes[2]=[0.3,0.2,0.43,0]
        lanes[3]=[0.8,0.3,0.9,0];lanes[5]=[0.4,0.29,0.55,0];lanes[13]=[Float(reach),900,0.45,0]
        return try CityStockTerrainUniforms(lanes)
    }
}
@MainActor private final class QALook {
    // Appearance is an opaque test token because player appearance rendering
    // is explicitly not part of this source scene. The actual logical owner
    // enforces token currentness; no Ashley resource is substituted.
    var current=UUID()
    func capture()->UUID? {current}
    func accepts(_ value:UUID)->Bool {value==current}
}
@main @MainActor enum X30PerspectiveSceneChecks {
    typealias Owner=CityLogicalFrameAdmission<UUID>
    static func main() throws {
        let a=CommandLine.arguments
        #if HIGHWAY_X30_QA_METAL
        try need(a.count==8,"scene source, composed root, legacy, advanced, terrain/traffic/street metallibs")
        #else
        try need(a.count==5,"scene source, composed root, legacy, advanced")
        #endif
        let fixture=try X30PerspectiveFixture.load(URL(fileURLWithPath:a[1]))
        let resources=try CityComposedVisualResources.load(root:URL(fileURLWithPath:a[2]))
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[3]))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[4]))
        let look=QALook()
        let clip=fixture.columns(fixture.clip),view=fixture.columns(fixture.view),projection=fixture.columns(fixture.projection)
        let material=try fixture.material()
        #if HIGHWAY_X30_QA_METAL
        guard let gpu=MTLCreateSystemDefaultDevice(),let queue=gpu.makeCommandQueue() else{throw X30MetalQAFault.missingDevice}
        let name=gpu.name.lowercased()
        #if os(macOS)
        guard gpu.registryID != 0 else{throw X30MetalQAFault.unsupportedDevice}
        #endif
        guard !["software","virtual","paravirtual","simulator","swiftshader"].contains(where:{name.contains($0)})
        else{throw X30MetalQAFault.unsupportedDevice}
        let terrainLib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[5]))
        let trafficLib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[6]))
        let streetLib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[7]))
        let coordinator=try CityX30SharedMetalCoordinator(queue:queue,terrainLibrary:terrainLib,trafficLibrary:trafficLib,streetLibrary:streetLib,
            resources:resources,legacy:legacy,advanced:advanced,start:fixture.start,capture:look.capture,accepts:look.accepts)
        let source=coordinator.source
        #else
        let source=try Owner(legacy:legacy,advanced:advanced,resource:resources.terrain,cache:.init(resources.terrain.selection),
            start:fixture.start,capture:look.capture,accepts:look.accepts)
        #endif
        let run=try source.resume()
        let input=try fixture.input(source.snapshot)
        func frame()throws->Owner.Frame {
            let camera=try require(source.camera(run:run),"actual camera")
            return try require(source.resolve(camera,input:input,eco:fixture.eco,reduced:fixture.reduced,quiet:fixture.quiet),"actual source candidate")
        }
        // A completely separate actual logical owner is opened solely as a
        // negative control. A matching physical tick/view/look is not enough.
        let foreign=try Owner(legacy:legacy,advanced:advanced,resource:resources.terrain,cache:.init(resources.terrain.selection),
            start:fixture.start,capture:look.capture,accepts:look.accepts)
        let foreignRun=try foreign.resume()
        let foreignCamera=try require(foreign.camera(run:foreignRun),"foreign actual camera")
        let foreignFrame=try require(foreign.resolve(foreignCamera,input:try fixture.input(foreign.snapshot),
            eco:fixture.eco,reduced:fixture.reduced,quiet:fixture.quiet),"foreign same-numeric frame")
        try need(foreign.current(foreignFrame) && !source.current(foreignFrame),"foreign same-clock source must be rejected")
        let current=try frame()
        try need(source.current(current),"current frame")
        let bins=current.terrain.bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
        try need(bins==fixture.bins && bins.flatMap{$0}.count==32,"actual perspective terrain selected words")
        try need(current.traffic.rows.map(\.id)==fixture.trafficRows.map(\.id),"actual candidate order")
        for (row,witness) in zip(current.traffic.rows,fixture.trafficRows) {
            try need(row.truck==witness.truck&&row.words==witness.words,"actual traffic word matrix \(row.id)")
        }
        try need(current.traffic.sedanIDs.count==5&&current.traffic.truckIDs.count==2,"actual moving traffic models")
        let props=Dictionary(uniqueKeysWithValues:current.street.states.map{($0.key.id,$0)})
        for witness in fixture.streetRows {
            let row=try require(props[witness.id]?.row,"actual scoped source street row")
            try need(row.batch==witness.batch&&row.matrix.words.map(\.bitPattern)==witness.matrix
                && [row.palette.x,row.palette.y,row.palette.z].map(\.bitPattern)==witness.palette
                && [row.event.x,row.event.y,row.event.z,row.event.w].map(\.bitPattern)==witness.event,"actual street row \(witness.id)")
        }
        let uniforms=try CityStreetDrawUniforms(glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,material:material,
            width:fixture.width,height:fixture.height,eye:.init(x:fixture.eye[0],y:fixture.eye[1],z:fixture.eye[2]),eco:fixture.eco,sourceReach:fixture.reach)
        let streetPlan=try require(source.withAcceptedStreet(current){try CityStreetDrawPlan(mesh:resources.street,catalogue:resources.streetCatalogue,states:$0.states,uniforms:uniforms)},"actual street prepared")
        let expected=Dictionary(grouping:fixture.streetRows,by:{ $0.batch }).mapValues{$0.map(\.id)}
        let actual=Dictionary(uniqueKeysWithValues:streetPlan.batches.map{($0.model.kind,$0.keys.map(\.id))})
        try need(actual==expected && streetPlan.glowKeys.count==40,"actual scoped perspective street selection")
        let trafficPlan=try require(source.withAcceptedTraffic(current){authority,run,row in
            try CityTrafficComposedPlan(authority:authority,run:run,query:row.query,frame:row,glClipColumns:clip,material:material,width:fixture.width,height:fixture.height,archive:resources.traffic)
        },"actual moving material")
        try need(trafficPlan.isCurrent(),"actual traffic plan authority")
        _=try CityTerrainContextClip.pack(clip,planes:fixture.planes)
        let expectedCounts=CityX30SharedPassCounts(terrain:bins.filter{ !$0.isEmpty }.count,
            movingTraffic:2,streetOpaque:expected.values.reduce(0){$0+($1.count+41)/42},streetGlow:1)
        try need(expectedCounts.terrain>0&&expectedCounts.streetOpaque>0,"source nonempty draw counts")
        print("X30_QA_PERSPECTIVE_NATIVE_SOURCE_PASS terrain=32 moving=7 street=132 glow=40 counts=\(expectedCounts)")
        #if HIGHWAY_X30_QA_METAL
        let target=try X30MetalTestTarget(gpu,width:fixture.width,height:fixture.height)
        let encoded=try coordinator.encode(frame:current,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:target.depth)
        try need(encoded.counts==expectedCounts,"actual composed draw counts")
        let result=try coordinator.readback(encoded)
        try need(result.counts==expectedCounts&&result.width==fixture.width&&result.height==fixture.height&&result.bgra.count==fixture.width*fixture.height*4,"actual composed readback size/counts")
        var covered=0,colors=Set<UInt32>()
        for i in stride(from:0,to:result.bgra.count,by:4) where result.bgra[i+3]>0 {
            covered+=1;colors.insert(UInt32(result.bgra[i])|UInt32(result.bgra[i+1])<<8|UInt32(result.bgra[i+2])<<16)
        }
        try need(covered>1000&&colors.count>100,"actual nonclear composed image")
        // Real terrain-only reference on a distinct owner, same source
        // camera and target dimensions. Nonterrain contribution must change
        // actual image pixels. This is not a full scene source GPU oracle.
        let terrainOnly=try CityTerrainContextMetal(queue:queue,library:terrainLib,mesh:resources.terrain)
        let terrainRun=try require(terrainOnly.selectionCache.begin(),"independent terrain begin")
        let terrainReceipt=try require(terrainOnly.selectionCache.select(input,run:terrainRun),"same perspective selection")
        let ground=try X30MetalTestTarget(gpu,width:fixture.width,height:fixture.height)
        let groundCommand=try require(queue.makeCommandBuffer(),"independent terrain command")
        let groundCounts=try terrainOnly.encodeOffscreen(commandBuffer:groundCommand,color:ground.color,depth:ground.depth,
            receipt:terrainReceipt,glClipColumns:clip,material:material)
        try need(groundCounts==expectedCounts.terrain,"terrain-only reference counts")
        let image=try ground.submitAndRead(groundCommand,current:{source.current(current)})
        var changed=0
        for y in 0..<fixture.height {for x in 0..<fixture.width {
            let i=(y*fixture.width+x)*4,j=y*image.rowBytes+x*4
            if (0..<4).contains(where:{result.bgra[i+$0] != image.bytes[j+$0]}) {changed+=1}
        }}
        try need(changed>20,"composed nonterrain pixels must change")
        try need(foreign.current(foreignFrame) && source.current(current) && !source.current(foreignFrame),
            "foreign rejection must isolate the distinct source owner while same-clock/look remain current")
        do{_=try coordinator.encode(frame:foreignFrame,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:target.depth);throw SceneFault("foreign actual frame accepted")}
        catch CityX30SharedPassFailure.stale {}
        // Retire same-clock A, resolve B, refuse A and its unsubmitted
        // encoded ticket; never return stale GPU results. Accepted target
        // must remain exactly unchanged through the rejected transaction.
        let stale=try coordinator.encode(frame:current,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:target.depth)
        look.current=UUID();let next=try frame()
        try need(!source.current(current)&&source.current(next),"same-tick appearance/currentness")
        do{_=try coordinator.readback(stale);throw SceneFault("stale actual command accepted")}
        catch CityX30SharedPassFailure.stale {}
        do{_=try coordinator.encode(frame:current,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:target.depth);throw SceneFault("stale actual frame accepted")}
        catch CityX30SharedPassFailure.stale {}
        let wrong=try X30MetalTestTarget(gpu,width:fixture.width-1,height:fixture.height)
        do{_=try coordinator.encode(frame:next,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:wrong.depth);throw SceneFault("wrong dimensions/target accepted")}
        catch CityX30SharedPassFailure.invalidTarget {}
        let probe=try require(queue.makeCommandBuffer(),"check untouched target")
        let preserved=try target.submitAndRead(probe,current:{source.current(next)})
        for y in 0..<fixture.height {
            let i=y*fixture.width*4,j=y*preserved.rowBytes
            try need(result.bgra[i..<i+fixture.width*4].elementsEqual(preserved.bytes[j..<j+fixture.width*4]),"rejected source changed accepted target")
        }
        // Repeat exact same numerical view through legitimate new owner
        // packet: currentness differs but unchanged fixture should redraw.
        let fresh=try coordinator.encode(frame:next,glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,color:target.color,depth:target.depth)
        let redraw=try coordinator.readback(fresh)
        try need(redraw.bgra==result.bgra,"same scene redraw differs")
        print("X30_QA_ACTUAL_COMPOSED_METAL_PASS device=\(gpu.name) covered=\(covered) colors=\(colors.count) nonterrainPixels=\(changed) stale=2 foreignReject=1 targetReject=1; offscreen only")
        #else
        look.current=UUID();let next=try frame()
        try need(!source.current(current)&&source.current(next) && !trafficPlan.isCurrent(),"same-clock source and plan retire")
        print("X30_QA_PERSPECTIVE_HOST_PASS actual logical owner + exact source counts; no GPU/Apple execution")
        #endif
        try source.retire();try foreign.retire()
    }
}
