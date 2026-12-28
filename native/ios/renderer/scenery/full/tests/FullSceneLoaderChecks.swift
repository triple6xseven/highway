import Foundation
import Metal
import simd

/// Actual native Swift parser, camera/selection and optional real Metal
/// offscreen pipeline test. No production framebuffer readback or GPU wait.
@main
enum FullSceneLoaderChecks {
    enum Failure: Error { case requirement(String) }
    static func require(_ pass: @autoclosure ()->Bool,_ message: String) throws { if !pass() { throw Failure.requirement(message) } }
    static func reject(_ action: () throws -> Void) throws {
        do { try action() } catch { return }
        throw Failure.requirement("accepted incompatible full scene payload/view")
    }
    static func equal(_ x: simd_float4x4,_ y: simd_float4x4)->Bool {
        x.columns.0==y.columns.0 && x.columns.1==y.columns.1 && x.columns.2==y.columns.2 && x.columns.3==y.columns.3
    }
    static func alteredAsset(_ bytes: Data, edit: (inout [String:Any])->Void) throws -> SliceAsset {
        var j=try JSONSerialization.jsonObject(with:bytes) as! [String:Any];edit(&j)
        return try SliceAsset.decode(data:JSONSerialization.data(withJSONObject:j))
    }
    static func camera(row: DriveFrame,road: NativeRoadProfile,aspect: Float)->NativeRendererMath.Camera {
        let point=SIMD3<Float>(Float(row.x),Float(row.y),Float(row.z))
        let axes=NativeRendererMath.vehicleAxes(yaw:Float(row.yaw),road:road.attitude(at:row.s))
        return NativeRendererMath.chase(position:point,vehicle:axes,aspect:aspect)
    }
    struct Rail: Decodable {
        struct Pose: Decodable { let s,lateral,x,y,z,yaw,roadHeading,grade: Double }
        let sourceRevision: String
        let vehicleID: Int
        let handling: String
        let poses: [Pose]
    }
    struct Stats {
        var views=0,placements=0,positive=0,negative=0,peakFaces=0,peakDraws=0,recovered=0
        var missing=Set<Int>()
    }
    static func compare(_ full: CanyonFullSceneryData,old: CanyonSceneryData,station: Double,
                        camera: NativeRendererMath.Camera,strictPrior: Bool,stats: inout Stats) throws {
        let frame=try full.prepare(camera:camera,station:station,drawableHeight:414)
        try require(frame.station==station && frame.camera.eye==camera.eye && equal(frame.camera.viewProjection,camera.viewProjection),"prepared frame rewrote camera or station")
        let f=CanyonFrustum(camera:camera)
        var triangles=0,draws=0,oldFaces=0
        for b in full.bodies {
            let cycle=frame.cycle(section:b.section),expectedCycle=full.nearestCycle(body:b,eye:camera.eye)
            try require(cycle==expectedCycle,"packed cycle and source nearest selection diverge")
            let selected=full.selection(body:b,frustum:f,frame:frame)
            // Brute seven placements, exact original index-window predicate
            // plus full leaf scan: no alternate cycle can be visible.
            for k in -3...3 {
                let offset=full.lap*Double(k),t=SIMD3<Float>(Float(offset.x),Float(offset.y),Float(offset.z))
                // Cheap independent leaf envelope first, then every window.
                var expected: Range<Int>?
                if f.visible(b.window.envelope,translation:t) {
                    var first:Int?,last:Int?
                    for i in b.window.bounds.indices where f.visible(b.window.bounds[i],translation:t) {first=first ?? i;last=i}
                    if let first,let last {expected=first*192..<min(b.indices.count,(last+1)*192)}
                }
                try require(expected == (k==cycle ? selected?.range:nil),"lost/duplicate original translated window")
                stats.placements+=1
            }
            let oldRange=old.bodies.first(where:{$0.section==b.section&&$0.cycle==cycle}).flatMap { x in
                x.window.visibleIndices(in:f,translation:x.translation)
            }
            if strictPrior {try require(selected?.range==oldRange,"previous replay geometry changed")}
            if let s=selected {
                let r=s.range;try require(r.lowerBound%3==0&&r.count%3==0&&r.upperBound<=b.indices.count,"bounded original draw range")
                triangles+=r.count/3;draws+=1
                if cycle<0 {stats.negative+=1};if cycle>0 {stats.positive+=1}
                if oldRange==nil {stats.missing.insert(b.section)}
            }
            if let r=oldRange {oldFaces+=r.count/3}
        }
        if triangles>oldFaces {stats.recovered+=1}
        try require(draws<=20 && triangles<=173_056,"bounded draw cost")
        stats.views+=1;stats.peakFaces=max(stats.peakFaces,triangles);stats.peakDraws=max(stats.peakDraws,draws)
        // Existing sky paint anchors are unchanged for every layer.
        for layer in 0..<3 {try require(full.skylineCenter(frame:frame,layer:layer)==old.skylineCenter(station:station,layer:layer),"original skyline centre/depth convention")}
    }

    static func compareAssets(_ full: CanyonFullSceneryData,old: CanyonSceneryData,fullBinary: Data,oldBinary: Data) throws {
        try require(full.bodies.map(\.section)==Array(0..<20)&&full.skylineLayers.count==3,"exact section/skyline IDs")
        try require(full.bodies.reduce(0){$0+$1.vertices.count}==149_547&&full.bodies.reduce(0){$0+$1.indices.count}==519_168,"full vertex/index receipt")
        try require(full.bodies.reduce(0){$0+$1.window.bounds.count}==2715,"original leaf spatial windows")
        func same(_ a: CanyonPackedSpan,_ b: CanyonPackedSpan) throws {
            try require(a.count==b.count&&a.stride==b.stride&&a.byteLength==b.byteLength&&a.sha256==b.sha256,"old descriptor changed")
            try require(fullBinary[a.offset..<a.offset+a.byteLength] == oldBinary[b.offset..<b.offset+b.byteLength],"old packed words changed")
        }
        for b in old.bodies {
            let a=full.bodies[b.section];try same(a.vertices,b.vertices);try same(a.indices,b.indices)
            try require(a.window.bounds.count==b.window.bounds.count,"old window count changed")
            for (p,q) in zip(a.window.bounds,b.window.bounds) {try require(p.min==q.min&&p.max==q.max,"old window bounds changed")}
        }
        try same(full.skylineIndices,old.skylineIndices)
        for (a,b) in zip(full.skylineLayers,old.skylineLayers) {try same(a.vertices,b.vertices);try require(a.depth==b.depth,"old depth pin changed")}
    }

    // Test harness only: actual compiled Metal shaders render to small private
    // offscreen textures, then explicitly wait/read back for exact A/B. The
    // production module has no such path, no texture allocation, no GPU wait.
    static func render(device: MTLDevice,queue: MTLCommandQueue,width: Int,height: Int,samples: Int,
                       encode: (MTLRenderCommandEncoder)throws->Void) throws -> Data {
        func tex(_ format: MTLPixelFormat,_ samples: Int)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
            d.storageMode = .private; d.usage = .renderTarget
            if samples>1 {d.textureType = .type2DMultisample;d.sampleCount=samples}
            return device.makeTexture(descriptor:d)
        }
        guard let color=tex(.bgra8Unorm_srgb,1),let depth=tex(.depth32Float,samples),
              let renderColor=(samples==1 ? color:tex(.bgra8Unorm_srgb,samples)),
              let command=queue.makeCommandBuffer() else {throw Failure.requirement("offscreen textures/command buffer")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=renderColor
        pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.01,green:0.02,blue:0.03,alpha:1)
        if samples>1 {pass.colorAttachments[0].resolveTexture=color;pass.colorAttachments[0].storeAction = .multisampleResolve}
        else {pass.colorAttachments[0].storeAction = .store}
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .dontCare
        guard let encoder=command.makeRenderCommandEncoder(descriptor:pass) else {throw Failure.requirement("offscreen render encoder")}
        try encode(encoder);encoder.endEncoding()
        let row=(width*4+255)/256*256
        guard let readback=device.makeBuffer(length:row*height,options:.storageModeShared),let blit=command.makeBlitCommandEncoder() else {throw Failure.requirement("test-only staging buffer")}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:width,height:height,depth:1),
                  to:readback,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*height)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        guard command.status == .completed else {throw Failure.requirement("actual GPU command failed \(String(describing:command.error))")}
        var bytes=Data();bytes.reserveCapacity(width*height*4)
        for y in 0..<height {bytes.append(Data(bytes:readback.contents().advanced(by:y*row),count:width*4))}
        return bytes
    }
    static func pixelsDifferent(_ a: Data,_ b: Data)->Int {
        precondition(a.count==b.count&&a.count%4==0);var n=0
        for i in stride(from: 0, to: a.count, by: 4) {
            if a[i] != b[i] || a[i+1] != b[i+1] || a[i+2] != b[i+2] || a[i+3] != b[i+3] {
                n += 1
            }
        }
        return n
    }
    static func distinctColors(_ bytes: Data)->Int {
        var colors=Set<UInt32>()
        for i in stride(from:0,to:bytes.count,by:4) {colors.insert(UInt32(bytes[i])|UInt32(bytes[i+1])<<8|UInt32(bytes[i+2])<<16|UInt32(bytes[i+3])<<24)}
        return colors.count
    }
    static func gpu(asset: SliceAsset,fullManifest: Data,fullBinary: Data,metalURL: URL) throws {
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else {throw Failure.requirement("test Metal device absent (CPU-only is separate)")}
        let library=try device.makeLibrary(URL:metalURL),road=try NativeRoadProfile(asset.route),w=288,h=133,aspect=Float(w)/Float(h)
        try require(device.supportsTextureSampleCount(1),"Metal single-sample target absent")
        let requested=[1,2,4]
        for sample in requested where !device.supportsTextureSampleCount(sample) {
            print("NATIVE_FULL_SCENE_METAL_SKIP samples=\(sample) reason=device_supportsTextureSampleCount_false")
        }
        for msaa in requested where device.supportsTextureSampleCount(msaa) {
            let old=try CanyonScenery(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:msaa,asset:asset)
            let full=try CanyonFullScenery(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:msaa,asset:asset,manifest:fullManifest,binary:fullBinary)
            func oldImage(_ c: NativeRendererMath.Camera,_ station: Double) throws->Data {
                try render(device:device,queue:queue,width:w,height:h,samples:msaa){enc in old.drawSkyline(enc,camera:c,station:station);old.drawBody(enc,camera:c,drawableHeight:h)}
            }
            func fullImage(_ c: NativeRendererMath.Camera,_ station: Double)throws->Data {
                let frame=try full.prepare(camera:c,station:station,drawableHeight:h)
                return try render(device:device,queue:queue,width:w,height:h,samples:msaa){enc in full.drawSkyline(enc,frame:frame);full.drawBody(enc,frame:frame)}
            }
            for i in [0,450,1000,asset.frames.count-1] {
                let row=asset.frames[i],c=camera(row:row,road:road,aspect:aspect),a=try oldImage(c,row.s),b=try fullImage(c,row.s)
                try require(distinctColors(b)>8,"actual Metal output is blank/flat")
                try require(pixelsDifferent(a,b)==0,"old matched replay pixels differ in actual Metal")
            }
            let reverse=NativeRendererMath.vehicleAxes(yaw:Float.pi,road:road.attitude(at:0))
            let rear=NativeRendererMath.chase(position:.zero,vehicle:reverse,aspect:aspect)
            let a=try oldImage(rear,0),b=try fullImage(rear,0),repeatImage=try fullImage(rear,0)
            let rearChanged=pixelsDifferent(a,b)
            try require(distinctColors(b)>8 && pixelsDifferent(b,repeatImage)==0 && rearChanged>0,
                        "rear translated source GPU render must restore real previously missing pixels deterministically")
            let last=road.stations.last!,end=NativeRendererMath.chase(position:last.position,vehicle:NativeRendererMath.vehicleAxes(yaw:last.heading,road:road.attitude(at:2400)),aspect:aspect)
            let oldFinish=try oldImage(end,2400),finish=try fullImage(end,2400),repeatFinish=try fullImage(end,2400),finishChanged=pixelsDifferent(oldFinish,finish)
            try require(distinctColors(finish)>8 && pixelsDifferent(finish,repeatFinish)==0 && finishChanged>0,
                        "positive-lap source GPU render must restore real previously missing pixels deterministically")
            print("NATIVE_FULL_SCENE_METAL_PASS samples=\(msaa) matchedFrames=4 pixelsCompared=\(w*h*4) oldVsFullDifferent=0 rearChangedPixels=\(rearChanged) positiveLapChangedPixels=\(finishChanged) repeatDifferent=0")
        }
    }

    static func main() throws {
        let args=CommandLine.arguments
        try require(args.count==6||args.count==7,"full dir/old dir/Kaido/ZXC/rail fixture [metallib]")
        let oldDir=URL(fileURLWithPath:args[2],isDirectory:true),fullDir=URL(fileURLWithPath:args[1],isDirectory:true)
        let oldM=try Data(contentsOf:oldDir.appendingPathComponent("CanyonScenery.json")),oldB=try Data(contentsOf:oldDir.appendingPathComponent("CanyonScenery.bin"))
        let fullM=try Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.json")),fullB=try Data(contentsOf:fullDir.appendingPathComponent("CanyonFullScenery.bin"))
        var full: CanyonFullSceneryData?, old: CanyonSceneryData?, zxc: SliceAsset?, road: NativeRoadProfile?
        for name in [args[3],args[4]] {
            let raw=try Data(contentsOf:URL(fileURLWithPath:name)),asset=try SliceAsset.decode(data:raw),v1=try CanyonSceneryData.decode(manifest:oldM,binary:oldB,asset:asset),v2=try CanyonFullSceneryData.decode(manifest:fullM,binary:fullB,asset:asset)
            try compareAssets(v2,old:v1,fullBinary:fullB,oldBinary:oldB)
            let profile=try NativeRoadProfile(asset.route);var stats=Stats()
            for row in asset.frames {for aspect in [Float(896)/414,Float(414)/896,2.4] {
                try compare(v2,old:v1,station:row.s,camera:camera(row:row,road:profile,aspect:aspect),strictPrior:true,stats:&stats)
            }}
            try require(stats.recovered==0&&stats.missing.isEmpty,"previous replay gains/losses")
            print("NATIVE_FULL_SCENE_CPU replay=\(asset.vehicle.id) projections=\(stats.views) brutePlacementChecks=\(stats.placements) peakFaces=\(stats.peakFaces) peakDraws=\(stats.peakDraws)")
            if asset.vehicle.id==31 {full=v2;old=v1;zxc=asset;road=profile}
        }
        guard let v2=full,let v1=old,let zxc,let road else {throw Failure.requirement("missing ZXC fixture")}
        let rail=try JSONDecoder().decode(Rail.self,from:Data(contentsOf:URL(fileURLWithPath:args[5])))
        try require(rail.sourceRevision==CanyonFullSceneryData.sourceRevision&&rail.vehicleID==31&&rail.handling=="sport"&&rail.poses.count==960,"actual original rail fixture pin")
        var actual=Stats()
        for p in rail.poses {for aspect in [Float(896)/414,Float(414)/896,2.4] {
            let axes=NativeRendererMath.vehicleAxes(yaw:Float(p.yaw),road:.init(heading:Float(p.roadHeading),grade:Float(p.grade),bank:0))
            let c=NativeRendererMath.chase(position:SIMD3(Float(p.x),Float(p.y),Float(p.z)),vehicle:axes,aspect:aspect)
            try compare(v2,old:v1,station:p.s,camera:c,strictPrior:false,stats:&actual)
        }}
        try require(actual.recovered>0&&actual.missing==Set([15,16,17,18]),"real rail views recover exact formerly omitted source sections")
        var controls=Stats()
        for i in stride(from:0,to:road.stations.count,by:12) {
            let s=road.stations[i]
            for lateral in [Float(-5),0,5] {for yaw in [-Float.pi/2,0,Float.pi/2,Float.pi] {for aspect in [Float(896)/414,Float(414)/896,2.4] {
                let axes=NativeRendererMath.vehicleAxes(yaw:s.heading+yaw,road:road.attitude(at:s.s))
                let p=s.point(offset:lateral,lift:0),c=NativeRendererMath.chase(position:p,vehicle:axes,aspect:aspect)
                try compare(v2,old:v1,station:s.s,camera:c,strictPrior:false,stats:&controls)
            }}}
        }
        try require(controls.positive>0&&controls.negative>0,"positive and negative translated cycles exercised")
        print("NATIVE_FULL_SCENE_CPU rail=\(actual.views) recovered=\(actual.recovered) missingRecovered=\(actual.missing.sorted()) controls=\(controls.views) placements=\(actual.placements+controls.placements) peakFaces=\(max(actual.peakFaces,controls.peakFaces))")

        // Wrong schema, headers, malformed descriptor, wrong route revision,
        // truncated/bit-corrupt payload, and camera/scope negative controls.
        try reject { _=try CanyonFullSceneryData.decode(manifest:oldM,binary:oldB,asset:zxc) }
        try reject { _=try CanyonSceneryData.decode(manifest:fullM,binary:fullB,asset:zxc) }
        try reject { _=try CanyonFullSceneryData.decode(manifest:fullM,binary:oldB,asset:zxc) }
        try reject { _=try CanyonFullSceneryData.decode(manifest:oldM,binary:fullB,asset:zxc) }
        var changed=fullB;changed[8]=1;try reject{_=try CanyonFullSceneryData.decode(manifest:fullM,binary:changed,asset:zxc)}
        changed=fullB;changed[changed.count-1]^=1;try reject{_=try CanyonFullSceneryData.decode(manifest:fullM,binary:changed,asset:zxc)}
        try reject{_=try CanyonFullSceneryData.decode(manifest:fullM,binary:Data(fullB.dropLast()),asset:zxc)}
        var changedM=fullM;changedM.append(32);try reject{_=try CanyonFullSceneryData.decode(manifest:changedM,binary:fullB,asset:zxc)}
        try reject{_=try CanyonFullSceneryData.decode(manifest:Data(fullM.dropLast(10)),binary:fullB,asset:zxc)}
        var malformed=try JSONSerialization.jsonObject(with:fullM) as! [String:Any]
        var sections=malformed["sections"] as! [[String:Any]],body=sections[0]["body"] as! [String:Any],span=body["vertices"] as! [String:Any]
        span["offset"]=Int.max;body["vertices"]=span;sections[0]["body"]=body;malformed["sections"]=sections
        let malformedBytes=try JSONSerialization.data(withJSONObject:malformed)
        try reject{_=try CanyonFullSceneryData.decode(manifest:malformedBytes,binary:fullB,asset:zxc)}
        try reject{_=try CanyonPackedSpan(offset:Int.max,byteLength:24,count:Int.max,stride:24,sha256:"").validatedEnd(stride:24,maximumCount:65536,limit:fullB.count)}
        let raw=try Data(contentsOf:URL(fileURLWithPath:args[4]))
        let wrong=try alteredAsset(raw){$0["sourceRevision"]=String(repeating:"a",count:40)}
        try reject{_=try CanyonFullSceneryData.decode(manifest:fullM,binary:fullB,asset:wrong)}
        let other=try alteredAsset(raw){j in var r=j["route"] as! [String:Any],s=r["samples"] as! [[String:Any]];s[15]["x"]=(s[15]["x"] as! Double)+0.01;r["samples"]=s;j["route"]=r}
        try reject{_=try CanyonFullSceneryData.decode(manifest:fullM,binary:fullB,asset:other)}
        let c=camera(row:zxc.frames[0],road:road,aspect:Float(896)/414)
        try reject{_=try v2.prepare(camera:c,station:2400.001,drawableHeight:414)}
        try reject{_=try v2.prepare(camera:c,station:Double.nan,drawableHeight:414)}
        try reject{_=try v2.prepare(camera:c,station:0,drawableHeight:0)}
        try reject{_=try v2.prepare(camera:c,station:1000,drawableHeight:414)}
        let zero=NativeRendererMath.Camera(viewProjection:matrix_identity_float4x4,eye:c.eye,axes:c.axes,halfTan:c.halfTan)
        try reject{_=try v2.prepare(camera:zero,station:0,drawableHeight:414)}
        print("NATIVE_FULL_SCENE_LOADER_HOST_CHECKS_PASS negativeVersionRouteHashCameraAndScope")
        if args.count==7 {try gpu(asset:zxc,fullManifest:fullM,fullBinary:fullB,metalURL:URL(fileURLWithPath:args[6]))}
    }
}
