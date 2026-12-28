import Foundation
import Metal
import CryptoKit

/// Real Mac offscreen perspective stage, using exact original source
/// boot uniforms and real three native libraries. No CPU substitute.
@main enum CityStageChaseMetalChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    struct Original:Decodable {
        struct Row:Decodable {let tick,width,height:Int,permitted:Bool,uniform:[[Float]]?,materialAllowed:Bool?}
        struct Trace:Decodable {let name:String,rows:[Row]}
        let pin,tree:String,traces:[Trace]
    }
    static func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
    static func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure(why)};return value}
    final class Completion<T:Sendable>:@unchecked Sendable {
        private let semaphore=DispatchSemaphore(value:0),lock=NSLock()
        private var value:T?
        func set(_ v:T){lock.lock();value=v;lock.unlock();semaphore.signal()}
        var received:Bool {lock.lock();defer{lock.unlock()};return value != nil}
        func wait()throws->T {
            guard semaphore.wait(timeout:.now()+20) == .success else{throw Failure("actual Metal completion timeout")}
            lock.lock();defer{lock.unlock()};return try CityStageChaseMetalChecks.need(value,"actual completion")
        }
    }
    struct Target {
        let width,height:Int
        let color,depth:MTLTexture
        let descriptor:MTLRenderPassDescriptor
        var rowBytes:Int {(width*4+255)/256*256}
        init(device:MTLDevice,width:Int,height:Int)throws {
            self.width=width;self.height=height
            func texture(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
                d.storageMode = .private;d.usage = .renderTarget
                return try need(device.makeTexture(descriptor:d),"actual offscreen texture")
            }
            color=try texture(.bgra8Unorm_srgb);depth=try texture(.depth32Float);descriptor=MTLRenderPassDescriptor()
            descriptor.colorAttachments[0].texture=color;descriptor.colorAttachments[0].loadAction = .clear;descriptor.colorAttachments[0].storeAction = .store
            descriptor.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            descriptor.depthAttachment.texture=depth;descriptor.depthAttachment.loadAction = .clear;descriptor.depthAttachment.clearDepth=1;descriptor.depthAttachment.storeAction = .store
        }
    }
    struct Image:Equatable {let color,depth:Data}
    static func readback(_ t:Target,device:MTLDevice,queue:MTLCommandQueue)throws->Image {
        let row=t.rowBytes,count=row*t.height
        let col=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback color"),dep=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback depth")
        let cmd=try need(queue.makeCommandBuffer(),"readback command"),blit=try need(cmd.makeBlitCommandEncoder(),"readback blit")
        for (src,dst) in [(t.color,col),(t.depth,dep)] {
            blit.copy(from:src,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:t.width,height:t.height,depth:1),
                      to:dst,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:count)
        }
        blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
        try require(cmd.status == .completed,"actual color/depth readback: \(String(describing:cmd.error))")
        // Rectangular exact drawable dimensions need padded GPU row strides.
        // Compare only real pixels: uninitialized padding is not evidence.
        func packed(_ buffer:MTLBuffer)->Data {
            var bytes=Data();bytes.reserveCapacity(t.width*t.height*4)
            for y in 0..<t.height {bytes.append(buffer.contents().advanced(by:y*row).assumingMemoryBound(to:UInt8.self),count:t.width*4)}
            return bytes
        }
        return .init(color:packed(col),depth:packed(dep))
    }
    static func changed(_ a:Data,_ b:Data)->Int {
        precondition(a.count==b.count)
        return stride(from:0,to:a.count,by:4).reduce(0){n,i in n+((0..<4).contains(where:{a[i+$0] != b[i+$0]}) ? 1:0)}
    }
    // First actual Apple GPU repeat gate diagnostic only. Render/readback
    // bytes and strict acceptance predicate are not changed. Always write to
    // stderr because an uncaught Swift test failure can truncate stdout.
    static func report(_ line:String) {FileHandle.standardError.write(Data((line+"\n").utf8))}
    static func sha(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    static func word(_ bytes:Data,_ i:Int)->UInt32 {
        UInt32(bytes[i]) | UInt32(bytes[i+1])<<8 | UInt32(bytes[i+2])<<16 | UInt32(bytes[i+3])<<24
    }
    static func readbackDifference(_ name:String,_ a:Data,_ b:Data,width:Int,height:Int,depth:Bool) {
        guard a.count==width*height*4,b.count==a.count else{report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC name=\(name) invalid lengths=\(a.count)/\(b.count) expected=\(width*height*4)");return}
        var pixels=0,bytes=0,minX=width,maxX = -1,minY=height,maxY = -1,maxByte=0
        var finiteA=0,finiteB=0,clearDepthA=0,clearDepthB=0,coveredA=0,coveredB=0,maxDepthDelta=0.0,depthAbove=0,depthBelow=0
        var samples=[String]()
        for i in stride(from:0,to:a.count,by:4) {
            let aw=word(a,i),bw=word(b,i),x=(i/4)%width,y=(i/4)/width
            if depth {
                let fa=Float(bitPattern:aw),fb=Float(bitPattern:bw)
                if fa.isFinite{finiteA+=1};if fb.isFinite{finiteB+=1}
                if fa==1{clearDepthA+=1};if fb==1{clearDepthB+=1}
                if fa.isFinite && fa<1{coveredA+=1};if fb.isFinite && fb<1{coveredB+=1}
                if fa.isFinite && fb.isFinite {maxDepthDelta=max(maxDepthDelta,abs(Double(fa)-Double(fb)));if fa>fb{depthAbove+=1};if fa<fb{depthBelow+=1}}
            }else{if a[i+3]>0{coveredA+=1};if b[i+3]>0{coveredB+=1}}
            guard aw != bw else{continue}
            pixels+=1;minX=min(minX,x);maxX=max(maxX,x);minY=min(minY,y);maxY=max(maxY,y)
            for k in 0..<4{let delta=abs(Int(a[i+k])-Int(b[i+k]));if delta != 0{bytes+=1;maxByte=max(maxByte,delta)}}
            if samples.count<8 {
                if depth{samples.append("\(x),\(y):\(String(aw,radix:16))/\(String(bw,radix:16))=\(Float(bitPattern:aw))/\(Float(bitPattern:bw))")}
                else{samples.append("\(x),\(y):\(Array(a[i..<(i+4)]))/\(Array(b[i..<(i+4)]))")}
            }
        }
        report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC name=\(name) size=\(width)x\(height) equal=\(a==b) shaA=\(sha(a)) shaB=\(sha(b)) changedPixels=\(pixels) changedBytes=\(bytes) maxByteDelta=\(maxByte) bbox=\(minX),\(minY)..\(maxX),\(maxY) covered=\(coveredA)/\(coveredB) finiteDepth=\(finiteA)/\(finiteB) clearDepth=\(clearDepthA)/\(clearDepthB) maxDepthDelta=\(maxDepthDelta) depthAboveBelow=\(depthAbove)/\(depthBelow) samples=\(samples.joined(separator:";"))")
    }
    /// Actual changed-color positions classified by genuine component
    /// depth/coverage, never inferred labels from a screenshot or CPU mesh.
    static func componentOverlap(full:Image,repeatFull:Image,scene:Image,repeatScene:Image,components:[String:Image])throws {
        let t1=try need(components["terrain-1"],"isolated native terrain first"),t2=try need(components["terrain-2"],"isolated native terrain second")
        let p1=try need(components["palm-1"],"isolated native Palm first"),p2=try need(components["palm-2"],"isolated native Palm second")
        let c1=try need(components["combined-1"],"independent source combined first"),c2=try need(components["combined-2"],"independent source combined second")
        let r1=try need(components["reverse-1"],"independent source reverse first"),r2=try need(components["reverse-2"],"independent source reverse second")
        let all=[full,repeatFull,scene,repeatScene,t1,t2,p1,p2,c1,c2,r1,r2]
        try require(all.allSatisfy{$0.color.count==full.color.count && $0.depth.count==full.depth.count},"component exact pixel grid")
        var fullChanges=0,sceneChanges=0,terrainChanges=0,palmChanges=0,combinedChanges=0,reverseChanges=0
        var overlapScene=0,overlapTerrain=0,overlapPalm=0,overlapCombined=0,overlapReverse=0
        var fullBehindCar=0,fullOnPalm=0,fullOnTerrain=0,fullOutsideSource=0,fullSameTerrainDepth=0,fullSameSceneDepth=0
        var sceneOverlapTerrain=0,sceneOverlapPalm=0
        for i in stride(from:0,to:full.color.count,by:4) {
            let f=word(full.color,i) != word(repeatFull.color,i),s=word(scene.color,i) != word(repeatScene.color,i)
            let t=word(t1.color,i) != word(t2.color,i),p=word(p1.color,i) != word(p2.color,i)
            let c=word(c1.color,i) != word(c2.color,i),r=word(r1.color,i) != word(r2.color,i)
            if s{sceneChanges+=1;if t{sceneOverlapTerrain+=1};if p{sceneOverlapPalm+=1}}
            if t{terrainChanges+=1};if p{palmChanges+=1};if c{combinedChanges+=1};if r{reverseChanges+=1}
            guard f else{continue}
            fullChanges+=1;if s{overlapScene+=1};if t{overlapTerrain+=1};if p{overlapPalm+=1};if c{overlapCombined+=1};if r{overlapReverse+=1}
            let fd=word(full.depth,i),sd=word(scene.depth,i),td=word(t1.depth,i),pd=word(p1.depth,i)
            if fd==td{fullSameTerrainDepth+=1};if fd==sd{fullSameSceneDepth+=1}
            let terrain=Float(bitPattern:td),palm=Float(bitPattern:pd),car=Float(bitPattern:fd),scenery=Float(bitPattern:sd)
            if car<scenery{fullBehindCar+=1}
            else if palm<1 && palm<=terrain{fullOnPalm+=1}
            else if terrain<1{fullOnTerrain+=1}
            else{fullOutsideSource+=1}
        }
        report("CITY_CHASE_GPU_COMPONENT_OVERLAP fullChanged=\(fullChanges) sameInstalledSceneChanged=\(sceneChanges) independentTerrainChanged=\(terrainChanges) independentPalmChanged=\(palmChanges) independentCombinedChanged=\(combinedChanges) independentReverseChanged=\(reverseChanges) fullOverlapScene=\(overlapScene) fullOverlapTerrain=\(overlapTerrain) fullOverlapPalm=\(overlapPalm) fullOverlapCombined=\(overlapCombined) fullOverlapReverse=\(overlapReverse) sceneOverlapTerrain=\(sceneOverlapTerrain) sceneOverlapPalm=\(sceneOverlapPalm) fullChangedCarInFront=\(fullBehindCar) fullChangedVisiblePalm=\(fullOnPalm) fullChangedVisibleTerrain=\(fullOnTerrain) fullChangedOutsideSource=\(fullOutsideSource) fullChangedDepthSameTerrain=\(fullSameTerrainDepth) fullChangedDepthSameScene=\(fullSameSceneDepth)")
    }
    /// Residual changed pixels relative to genuine **rendered opaque car
    /// depth**, not a guessed car bounding box or screenshot. The exact
    /// Manhattan distance and hypothetical tile co-residency are spatial
    /// evidence only (the driver does not disclose its actual tile size).
    static func residualSpatial(_ label:String,_ a:Image,_ b:Image,scenery:Image,repeatScenery:Image,opticalMask:Image?,width:Int,height:Int)throws {
        let count=width*height,images=[a,b,scenery,repeatScenery]+(opticalMask.map{[$0]} ?? [])
        try require(count>0 && images.allSatisfy{$0.color.count==count*4 && $0.depth.count==count*4},"actual residual exact pixel grid")
        let far=width+height+1,sizes=[8,16,32,64],radii=[1,2,4,8,16,32,64,128]
        var distance=[Int](repeating:far,count:count),tiles=sizes.map{_ in Set<Int>()}
        var car=0,carMinX=width,carMinY=height,carMaxX = -1,carMaxY = -1,carDepthChanges=0
        var optical=0,optMinX=width,optMinY=height,optMaxX = -1,optMaxY = -1
        for i in 0..<count {
            // Actual optical alpha from the independently rendered
            // authentic optical pipeline against copied full opaque depth.
            if let opticalMask,opticalMask.color[i*4+3]>0 {
                let x=i%width,y=i/width;optical+=1;optMinX=min(optMinX,x);optMinY=min(optMinY,y);optMaxX=max(optMaxX,x);optMaxY=max(optMaxY,y)
            }
            let j=i*4,ad=Float(bitPattern:word(a.depth,j)),bd=Float(bitPattern:word(b.depth,j)),sd=Float(bitPattern:word(scenery.depth,j)),rd=Float(bitPattern:word(repeatScenery.depth,j))
            // Use either genuine full depth mask, never an approximate
            // transparent optical silhouette. Scene depth must be finite.
            if ad<sd || bd<rd {
                let x=i%width,y=i/width;distance[i]=0;car+=1
                carMinX=min(carMinX,x);carMinY=min(carMinY,y);carMaxX=max(carMaxX,x);carMaxY=max(carMaxY,y)
                if ad != bd{carDepthChanges+=1}
                for (k,size) in sizes.enumerated(){tiles[k].insert((y/size)*((width+size-1)/size)+x/size)}
            }
        }
        try require(car>100,"actual opaque car depth mask present")
        // Zero visible optics is valid evidence for this particular view;
        // the actual source geometry/pipeline still executed and was depth
        // tested. Report the observed count, never assume a silhouette.
        // Exact two-pass L1 distance transform, unit grid edges, no GPU,
        // geometry, depth, color or stage state modifications.
        for y in 0..<height {for x in 0..<width {
            let i=y*width+x;if x>0{distance[i]=min(distance[i],distance[i-1]+1)};if y>0{distance[i]=min(distance[i],distance[i-width]+1)}
        }}
        for y in (0..<height).reversed(){for x in (0..<width).reversed(){
            let i=y*width+x;if x+1<width{distance[i]=min(distance[i],distance[i+1]+1)};if y+1<height{distance[i]=min(distance[i],distance[i+width]+1)}
        }}
        var countChanged=0,minDistance=far,maxDistance=0,nearCounts=radii.map{_ in 0},tileCounts=sizes.map{_ in 0}
        var equalFirst=0,equalSecond=0,equalNeither=0,sceneColorChanged=0,changedDepthSameScene=0,changedDepthDiff=0
        var firstSameDepthDiff=0,secondSameDepthDiff=0,residualMinX=width,residualMinY=height,residualMaxX = -1,residualMaxY = -1
        var overlapOptics=0,outsideBothMasks=0,outsideBothBBoxes=0,aboveBoth=0
        for i in 0..<count {
            let j=i*4,aw=word(a.color,j),bw=word(b.color,j),sw=word(scenery.color,j),rw=word(repeatScenery.color,j)
            let ad=word(a.depth,j),bd=word(b.depth,j),sd=word(scenery.depth,j),rd=word(repeatScenery.depth,j)
            if ad==sd && aw != sw{firstSameDepthDiff+=1};if bd==rd && bw != rw{secondSameDepthDiff+=1}
            guard aw != bw else{continue}
            let x=i%width,y=i/width,d=distance[i];countChanged+=1;minDistance=min(minDistance,d);maxDistance=max(maxDistance,d)
            if let opticalMask {
                if opticalMask.color[j+3]>0{overlapOptics+=1}else if d>0{outsideBothMasks+=1}
                let insideCar=x>=carMinX && x<=carMaxX && y>=carMinY && y<=carMaxY,insideOptics=x>=optMinX && x<=optMaxX && y>=optMinY && y<=optMaxY
                if !insideCar && !insideOptics{outsideBothBBoxes+=1};if y<min(carMinY,optMinY){aboveBoth+=1}
            }
            residualMinX=min(residualMinX,x);residualMinY=min(residualMinY,y);residualMaxX=max(residualMaxX,x);residualMaxY=max(residualMaxY,y)
            for (k,r) in radii.enumerated() where d<=r{nearCounts[k]+=1}
            for (k,size) in sizes.enumerated() where tiles[k].contains((y/size)*((width+size-1)/size)+x/size){tileCounts[k]+=1}
            if sw != rw{sceneColorChanged+=1}
            // Stable scenery color is independent actual GPU readback. A
            // changed pixel may match first or second, or neither; never
            // infer a car optical blend solely from matching depth.
            if aw==sw && sw==rw{equalFirst+=1}else if bw==sw && sw==rw{equalSecond+=1}else{equalNeither+=1}
            if ad==bd && ad==sd && ad==rd{changedDepthSameScene+=1};if ad != bd{changedDepthDiff+=1}
        }
        let nearText=zip(radii,nearCounts).map{String($0.0)+":"+String($0.1)}.joined(separator:",")
        let tileText=zip(sizes,tileCounts).map{String($0.0)+":"+String($0.1)}.joined(separator:",")
        report("CITY_CHASE_GPU_RESIDUAL_SPATIAL label=\(label) sourceSceneStable=\(scenery==repeatScenery) colorChanges=\(countChanged) changedBBox=\(residualMinX),\(residualMinY)..\(residualMaxX),\(residualMaxY) carDepthPixels=\(car) carDepthBBox=\(carMinX),\(carMinY)..\(carMaxX),\(carMaxY) carDepthChanged=\(carDepthChanges) actualOpticalAvailable=\(opticalMask != nil) actualOpticalPixels=\(opticalMask == nil ? -1:optical) actualOpticalBBox=\(optMinX),\(optMinY)..\(optMaxX),\(optMaxY) opticalDepthMatchesPair=\(opticalMask?.depth==a.depth && opticalMask?.depth==b.depth) fullResidualOverlapOptical=\(opticalMask == nil ? -1:overlapOptics) fullResidualOutsideBothMasks=\(opticalMask == nil ? -1:outsideBothMasks) fullResidualOutsideBothBBoxes=\(opticalMask == nil ? -1:outsideBothBBoxes) fullResidualAboveBothBBoxes=\(opticalMask == nil ? -1:aboveBoth) minManhattan=\(minDistance) maxManhattan=\(maxDistance) withinRadii=\(nearText) candidateTileCoResidency=\(tileText) firstMatchesStableScene=\(equalFirst) secondMatchesStableScene=\(equalSecond) neitherOrSceneUnstable=\(equalNeither) changedSceneColor=\(sceneColorChanged) changedDepthSameScene=\(changedDepthSameScene) changedDepthDiff=\(changedDepthDiff) firstAllSameDepthColorDiffVsScene=\(firstSameDepthDiff) secondAllSameDepthColorDiffVsScene=\(secondSameDepthDiff)")
    }
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==14 || a.count==15,"actual world/placement/Palm/terrain/textures/stock/ZXC assets, three metallibs and original shared Chase source, optional cold context")
        let coldContext=a.count==15 ? a[14]:"--cold-full-first"
        try require(["--cold-full-first","--cold-scene-first","--cold-scene-then-vehicle-install"].contains(coldContext),"explicit actual cold context")
        report("CITY_CHASE_GPU_COLD_PROCESS context=\(coldContext) pid=\(ProcessInfo.processInfo.processIdentifier) freshExecutableProcess=1 driverCacheMayPersistAcrossProcesses=1 originalStrictFirstFullRequired=1")
        func url(_ i:Int)->URL {URL(fileURLWithPath:a[i])}
        func bytes(_ u:URL)throws->Data {try Data(contentsOf:u)}
        func t(_ n:String)throws->Data {try bytes(url(5).appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(url(1)),placement:bytes(url(2)),palmDescriptor:bytes(url(3)),palmPackageRoot:url(4),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let stock=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(url(7))),source=try JSONDecoder().decode(Original.self,from:bytes(url(13)))
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree,"original exact source witness")
        let fixedDry=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="dry"},"actual source fixed material").uniform)
        func initial(_ orientation:String)throws->Original.Row {
            let row=try need(source.traces.first{$0.name=="orbital-cross-park/"+orientation}?.rows.first,"original source initial camera")
            try require(row.tick==0 && row.permitted && row.materialAllowed==true,"actual initial source material qualified")
            return row
        }
        let wide=try initial("landscape"),tall=try initial("portrait"),uniform=try need(wide.uniform,"actual landscape material"),portraitUniform=try need(tall.uniform,"actual portrait material")
        let device=try need(MTLCreateSystemDefaultDevice(),"actual Metal device"),queue=try need(device.makeCommandQueue(),"actual queue"),ground=try device.makeLibrary(URL:url(10)),palm=try device.makeLibrary(URL:url(11)),vehicle=try device.makeLibrary(URL:url(12))
        let stage=try CityPracticeStage.open(resources),other=try CityPracticeStage.open(resources)
        let landscape=try Target(device:device,width:wide.width,height:wide.height),portrait=try Target(device:device,width:tall.width,height:tall.height),square=try Target(device:device,width:512,height:512)
        func sample(_ stage:CityPracticeStage,_ target:Target,reset:Bool=true)throws->CityStageChaseFrame {
            try need(stage.sampleChase(need(stage.frame(reducedMotion:true),"actual committed scenery"),displaySeconds:0,resetView:reset,width:target.width,height:target.height),"actual current source cut")
        }
        func install(_ f:CityStageChaseFrame,_ target:Target,_ u:[[Float]])throws->UUID? {
            if coldContext == "--cold-scene-then-vehicle-install" {
                return try stage.installChaseSceneThenVehicleForMetalTest(f,sourceUniform:u,width:target.width,height:target.height,device:device,queue:queue,groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9))
            }
            return try stage.installChaseMetal(f,sourceUniform:u,width:target.width,height:target.height,device:device,queue:queue,groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9))
        }
        func renderOn(_ actual:CityPracticeStage,_ f:CityStageChaseFrame,_ target:Target,_ u:[[Float]])throws->(Image,CityPracticeStage.ChaseMetalSubmission) {
            let before=actual.readout,box=Completion<CityPracticeStage.MetalCompletion>()
            let r=try need(actual.submitChaseMetal(f,sourceUniform:u,width:target.width,height:target.height,descriptor:target.descriptor,completion:box.set),"actual stage perspective scene+car command")
            let c=try box.wait()
            try require(c.completed && c.id==r.id && c.tick==r.tick && r.tick==before.snapshot.ticks,"actual separate GPU completion of exact submitted frame")
            try require(r.viewID==f.viewID && r.vehicle.chaseViewID==f.viewID && r.vehicle.reference == .qualifiedChase && r.geometryBytes==1561024 && r.vehicle.actualBufferBytes==1415328 && r.vehicle.uniformBytes==1056 &&
                        r.terrain.textureBaseBytes==5430080 && r.terrain.patchIDs.count==16 && r.physicalPalmIDs.count==12 && r.palms.siteIDs.count==12 && r.vehicle.opaqueDraws==5 && r.vehicle.opticalDraws==1,
                        "actual matched source scene/car receipts, copied values not escaping encoder")
            try require(actual.readout==before,"actual GPU command/readback never updates native physics")
            return (try readback(target,device:device,queue:queue),r)
        }
        func render(_ f:CityStageChaseFrame,_ target:Target,_ u:[[Float]])throws->(Image,CityPracticeStage.ChaseMetalSubmission) {
            try renderOn(stage,f,target,u)
        }
        func stale(_ f:CityStageChaseFrame,_ target:Target)throws {
            let box=Completion<CityPracticeStage.MetalCompletion>(),before=stage.readout
            try require(try stage.submitChaseMetal(f,sourceUniform:[],width:target.width,height:target.height,descriptor:target.descriptor,completion:box.set)==nil && !box.received && stage.readout==before,"stale/foreign stage frame denied before material, command or callback")
        }
        let initialView=try sample(stage,landscape),foreign=try sample(other,landscape)
        try require(try install(foreign,landscape,[])==nil,"foreign stage cannot install actual scene/car owner")
        let owner=try need(install(initialView,landscape,uniform),"one actual private pair")
        do{_=try install(initialView,landscape,uniform);throw Failure("duplicate GPU pair allocated")}catch CityStageError.metalAlreadyInstalled{}
        // Cold scene-first is a distinct executable context. The first
        // actual scene and its actual second render are strict evidence,
        // never warm-up/discarded. The subsequent original first full uses
        // its own still-untouched landscape target, not a warmed texture.
        var coldFirstScene:Image?,coldSceneFailure:String?
        if coldContext == "--cold-scene-first" {
            let coldTarget=try Target(device:device,width:landscape.width,height:landscape.height)
            try require(coldTarget.color !== landscape.color && coldTarget.depth !== landscape.depth,"separate actual cold-scene and first-full targets")
            func firstScene()throws->Image {
                let done=Completion<Bool>()
                try require(try stage.sceneryOnlyChaseForMetalTest(initialView,sourceUniform:uniform,width:coldTarget.width,height:coldTarget.height,descriptor:coldTarget.descriptor,completion:done.set)==true && done.wait(),"actual cold scene command completed")
                return try readback(coldTarget,device:device,queue:queue)
            }
            report("CITY_CHASE_GPU_COLD_FIRST_RENDER context=\(coldContext) rasterDrawsBeforeFirstScene=0 originalFullTargetUntouched=1 sameInstalledOwner=\(owner)")
            do {
                let cold1=try firstScene(),cold2=try firstScene();coldFirstScene=cold1
                readbackDifference("cold-first-vs-second-scene-color",cold1.color,cold2.color,width:coldTarget.width,height:coldTarget.height,depth:false)
                readbackDifference("cold-first-vs-second-scene-depth",cold1.depth,cold2.depth,width:coldTarget.width,height:coldTarget.height,depth:true)
                report("CITY_CHASE_GPU_COLD_SCENE_STRICT colorEqual=\(cold1.color==cold2.color) depthEqual=\(cold1.depth==cold2.depth) firstActualSceneRequired=1")
                if cold1 != cold2{coldSceneFailure="actual first cold scenery-only repeated exact color/depth"}
            }catch{coldSceneFailure="actual cold scenery probe failed: \(error)";report("CITY_CHASE_GPU_COLD_SCENE_FAILED \(coldSceneFailure!)")}
        }else{
            report("CITY_CHASE_GPU_COLD_FIRST_RENDER context=\(coldContext) rasterDrawsBeforeFirstFull=0 installOrder=\(coldContext == "--cold-scene-then-vehicle-install" ? "scenery-then-vehicle":"vehicle-then-scenery")")
        }
        let (full,first)=try render(initialView,landscape,uniform),(repeatImage,repeatReceipt)=try render(initialView,landscape,uniform)
        // Preserve the actual two original render calls and the exact
        // previous conjunction. Inspect each component on real GPU bytes;
        // never tolerate a changed pixel or retry a failed render as success.
        report("CITY_CHASE_GPU_REPEAT_RECEIPTS device=\(device.name) unifiedMemory=\(device.hasUnifiedMemory) colorEqual=\(full.color==repeatImage.color) depthEqual=\(full.depth==repeatImage.depth) installedOwner=\(owner) firstOwner=\(first.ownerID) secondOwner=\(repeatReceipt.ownerID) firstOwnerMatch=\(first.ownerID==owner) secondOwnerMatch=\(repeatReceipt.ownerID==owner) firstCarOwner=\(first.vehicle.ownerID) secondCarOwner=\(repeatReceipt.vehicle.ownerID) carOwnerMatch=\(first.vehicle.ownerID==repeatReceipt.vehicle.ownerID) firstID=\(first.id) secondID=\(repeatReceipt.id) distinctSubmission=\(first.id != repeatReceipt.id) firstView=\(first.viewID) secondView=\(repeatReceipt.viewID) initialView=\(initialView.viewID) currentTick=\(stage.readout.snapshot.ticks) rowBytes=\(landscape.rowBytes)")
        readbackDifference("first-vs-second-color",full.color,repeatImage.color,width:landscape.width,height:landscape.height,depth:false)
        readbackDifference("first-vs-second-depth",full.depth,repeatImage.depth,width:landscape.width,height:landscape.height,depth:true)
        if full != repeatImage {
            // No third draw and no modification of the failed images: a
            // second blit of the exact current target distinguishes unstable
            // readback from a real repeat-render difference. Even identical
            // reread never rescues the original strict failed comparison.
            do {
                let reread=try readback(landscape,device:device,queue:queue)
                readbackDifference("second-vs-reread-color",repeatImage.color,reread.color,width:landscape.width,height:landscape.height,depth:false)
                readbackDifference("second-vs-reread-depth",repeatImage.depth,reread.depth,width:landscape.width,height:landscape.height,depth:true)
            }catch{report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC reread failed=\(error)")}
        }
        var componentFailure:String?
        do {
            // Same actual installed production scenery owner, no car, no
            // change to first/second original images. Then isolate actual
            // terrain/Palm owners once, actual plan/texture/geometry, with a
            // separate target so prior production target readback stays real.
            let diagnostic=try Target(device:device,width:landscape.width,height:landscape.height),before=stage.readout
            func sameInstalledScene(matchFullPreViewport:Bool=false)throws->Image {
                let done=Completion<Bool>()
                try require(try stage.sceneryOnlyChaseForMetalTest(initialView,sourceUniform:uniform,width:diagnostic.width,height:diagnostic.height,descriptor:diagnostic.descriptor,matchFullPreViewport:matchFullPreViewport,completion:done.set)==true && done.wait(),"same installed actual scene completed")
                return try readback(diagnostic,device:device,queue:queue)
            }
            let scene1=try sameInstalledScene(),scene2=try sameInstalledScene()
            readbackDifference("same-installed-scene-color",scene1.color,scene2.color,width:diagnostic.width,height:diagnostic.height,depth:false)
            readbackDifference("same-installed-scene-depth",scene1.depth,scene2.depth,width:diagnostic.width,height:diagnostic.height,depth:true)
            var components=[String:Image]()
            try require(try stage.splitChaseComponentsForMetalTest(initialView,sourceUniform:uniform,width:diagnostic.width,height:diagnostic.height,descriptor:diagnostic.descriptor,groundLibrary:ground,palmLibrary:palm,textureFolder:url(6),capture:{name in
                try require(components[name]==nil,"unique component image identity")
                components[name]=try readback(diagnostic,device:device,queue:queue)
                report("CITY_CHASE_GPU_COMPONENT_IMAGE name=\(name) color=\(sha(components[name]!.color)) depth=\(sha(components[name]!.depth)) independentActualSourceOwners=1")
            })==true && components.count==8 && stage.readout==before,"all eight exact actual component readbacks without physics changes")
            var unstable=[String]()
            if scene1 != scene2{unstable.append("same-installed-scene")}
            for name in ["terrain","palm","combined","reverse"] {
                let x=try need(components[name+"-1"],"component first"),y=try need(components[name+"-2"],"component second")
                readbackDifference("independent-\(name)-color",x.color,y.color,width:diagnostic.width,height:diagnostic.height,depth:false)
                readbackDifference("independent-\(name)-depth",x.depth,y.depth,width:diagnostic.width,height:diagnostic.height,depth:true)
                if x != y{unstable.append(name)}
            }
            try componentOverlap(full:full,repeatFull:repeatImage,scene:scene1,repeatScene:scene2,components:components)
            // Distinct allocations may legitimately differ in driver
            // scheduling. The factual comparisons, never a tolerance.
            let combined=try need(components["combined-1"],"actual separate combined"),reverse=try need(components["reverse-1"],"actual separate reverse")
            readbackDifference("same-installed-vs-independent-combined-color",scene1.color,combined.color,width:diagnostic.width,height:diagnostic.height,depth:false)
            readbackDifference("combined-vs-reverse-depth",combined.depth,reverse.depth,width:diagnostic.width,height:diagnostic.height,depth:true)
            report("CITY_CHASE_GPU_COMPONENT_SUMMARY unstable=\(unstable.joined(separator:",")) sameInstalledScene=1 independentlyAllocatedExactOwners=1 originalStrictGateUnchanged=1")
            // Original full repeat is immutable evidence. This new matrix
            // changes actual target residency and pre-scene viewport state,
            // not source view/material/geometry or the strict first gate.
            var opticalMask:Image?
            do {
                // A failed driver depth-to-depth copy remains an explicit
                // diagnostic failure, not a synthetic mask and not a
                // reason to suppress the distinct real target matrix.
                let opticalTarget=try Target(device:device,width:landscape.width,height:landscape.height)
                opticalTarget.descriptor.depthAttachment.loadAction = .load
                var opticalReadbacks=[String:Image]()
                try require(try stage.opticalDepthMaskChaseForMetalTest(initialView,sourceUniform:uniform,width:opticalTarget.width,height:opticalTarget.height,sourceDepth:landscape.depth,descriptor:opticalTarget.descriptor,vehicleLibrary:vehicle,baseURL:url(8),sidecarURL:url(9),capture:{name in
                    opticalReadbacks[name]=try readback(opticalTarget,device:device,queue:queue)
                })==true && opticalReadbacks.count==2,"actual authored optical draw onto copied original full opaque depth")
                let mask1=try need(opticalReadbacks["optical-depth-mask-1"],"optical mask first"),mask2=try need(opticalReadbacks["optical-depth-mask-2"],"optical mask second")
                readbackDifference("actual-authored-optical-coverage-color",mask1.color,mask2.color,width:landscape.width,height:landscape.height,depth:false)
                readbackDifference("actual-authored-optical-copied-depth",mask1.depth,repeatImage.depth,width:landscape.width,height:landscape.height,depth:true)
                try require(mask1.depth==repeatImage.depth && mask2.depth==repeatImage.depth,"actual copied original opaque depth preserved by genuine optical draw")
                let opticalCoverageChanges=stride(from:3,to:mask1.color.count,by:4).reduce(0){$0+((mask1.color[$1]>0) != (mask2.color[$1]>0) ? 1:0)}
                report("CITY_CHASE_GPU_OPTICAL_COVERAGE actualCopiedDepth=1 originalOpticalPipeline=1 coverageChangedPixels=\(opticalCoverageChanges) sourceFullDepthExact=1")
                if mask1 != mask2{unstable.append("actual-optical-mask-repeat")}
                opticalMask=mask1
            }catch{
                report("CITY_CHASE_GPU_OPTICAL_COVERAGE_FAILED actualMaskUnavailable=1 error=\(error)")
                unstable.append("actual-optical-mask-unavailable")
            }
            try residualSpatial("original-reused",full,repeatImage,scenery:scene1,repeatScenery:scene2,opticalMask:opticalMask,width:landscape.width,height:landscape.height)
            let redundant1=try sameInstalledScene(matchFullPreViewport:true),redundant2=try sameInstalledScene(matchFullPreViewport:true)
            func matrixPair(_ label:String,_ x:Image,_ y:Image,fullPair:Bool)throws {
                readbackDifference("residual-"+label+"-color",x.color,y.color,width:landscape.width,height:landscape.height,depth:false)
                readbackDifference("residual-"+label+"-depth",x.depth,y.depth,width:landscape.width,height:landscape.height,depth:true)
                if fullPair{try residualSpatial(label,x,y,scenery:scene1,repeatScenery:scene2,opticalMask:opticalMask,width:landscape.width,height:landscape.height)}
                if x != y{unstable.append(label)}
            }
            try matrixPair("same-installed-redundant-viewport",redundant1,redundant2,fullPair:false)
            try matrixPair("scene-vs-redundant-viewport",scene2,redundant1,fullPair:false)
            let (afterScene1,afterReceipt1)=try render(initialView,diagnostic,uniform),(afterScene2,afterReceipt2)=try render(initialView,diagnostic,uniform)
            try require(afterReceipt1.ownerID==owner && afterReceipt2.ownerID==owner && afterReceipt1.vehicle.ownerID==first.vehicle.ownerID && afterReceipt2.vehicle.ownerID==first.vehicle.ownerID,"same actual installed full owner on prior scenery target")
            try matrixPair("full-after-scene",afterScene1,afterScene2,fullPair:true)
            // Compare first cold output to genuine later same-owner stable
            // output, not merely two identically wrong cold frames.
            try matrixPair("original-first-full-vs-after-scene",full,afterScene1,fullPair:true)
            if let coldFirstScene{try matrixPair("cold-first-scene-vs-later-scene",coldFirstScene,scene1,fullPair:false)}
            let targetA=try Target(device:device,width:landscape.width,height:landscape.height),targetB=try Target(device:device,width:landscape.width,height:landscape.height)
            try require(targetA.color !== targetB.color && targetA.depth !== targetB.depth && targetA.color !== landscape.color && targetB.color !== diagnostic.color,"independent actual fresh attachment identities")
            let (a1,ra1)=try render(initialView,targetA,uniform),(b1,rb1)=try render(initialView,targetB,uniform)
            let (a2,ra2)=try render(initialView,targetA,uniform),(b2,rb2)=try render(initialView,targetB,uniform)
            try require([ra1,rb1,ra2,rb2].allSatisfy{$0.ownerID==owner && $0.vehicle.ownerID==first.vehicle.ownerID && $0.viewID==initialView.viewID && $0.tick==first.tick} && Set([ra1.id,rb1.id,ra2.id,rb2.id]).count==4,"same exact real full owner and new command identities, independently allocated actual targets")
            report("CITY_CHASE_GPU_RESIDUAL_TARGETS owner=\(owner) originalColor=\(ObjectIdentifier(landscape.color)) diagnosticColor=\(ObjectIdentifier(diagnostic.color)) newColorA=\(ObjectIdentifier(targetA.color)) newColorB=\(ObjectIdentifier(targetB.color)) originalDepth=\(ObjectIdentifier(landscape.depth)) newDepthA=\(ObjectIdentifier(targetA.depth)) newDepthB=\(ObjectIdentifier(targetB.depth)) colorStorageMode=\(targetA.color.storageMode.rawValue) depthStorageMode=\(targetA.depth.storageMode.rawValue) firstUseA/BThenAlternatingReuse=1")
            try matrixPair("fresh-target-cross",a1,b1,fullPair:true)
            try matrixPair("reuse-target-A",a1,a2,fullPair:true)
            try matrixPair("reuse-target-B",b1,b2,fullPair:true)
            try matrixPair("same-owner-target-cross-vs-after-scene",a1,afterScene1,fullPair:true)
            // A second genuine full stage/resource pair at the exact same
            // original boot pose. Different actual owner/targets, not a
            // replacement geometry/pipeline; no scene or material import.
            let cold=try Target(device:device,width:landscape.width,height:landscape.height)
            try require(foreign.readout.snapshot==initialView.readout.snapshot && foreign.camera.view.metalClip==initialView.camera.view.metalClip,"independent exact same source pose/clip")
            let otherOwner=try need(other.installChaseMetal(foreign,sourceUniform:uniform,width:cold.width,height:cold.height,device:device,queue:queue,groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9)),"fresh independent actual complete pair")
            let (cold1,coldReceipt1)=try renderOn(other,foreign,cold,uniform),(cold2,coldReceipt2)=try renderOn(other,foreign,cold,uniform)
            try require(otherOwner != owner && coldReceipt1.ownerID==otherOwner && coldReceipt2.ownerID==otherOwner && coldReceipt1.vehicle.ownerID != first.vehicle.ownerID && coldReceipt1.vehicle.ownerID==coldReceipt2.vehicle.ownerID,"fresh independent actual same-source full resource pair")
            try matrixPair("fresh-independent-full-owner",cold1,cold2,fullPair:true)
            try matrixPair("fresh-owner-vs-original-owner-fresh-target",cold1,a1,fullPair:true)
            report("CITY_CHASE_GPU_RESIDUAL_MATRIX unstable=\(unstable.joined(separator:",")) actualIndependentTargetPair=1 actualAlternatingReuse=1 sameInstalledScenePreViewport=1 actualFreshFullOwner=1 unchangedOriginalFirstTwo=1")
            if !unstable.isEmpty{componentFailure="actual component repeat instability: \(unstable.joined(separator:","))"}
        }catch{componentFailure="actual component diagnostic failed: \(error)";report("CITY_CHASE_GPU_COMPONENT_FAILED \(componentFailure!)")}
        try require(full==repeatImage && first.ownerID==owner && repeatReceipt.ownerID==owner && first.vehicle.ownerID==repeatReceipt.vehicle.ownerID && first.id != repeatReceipt.id,"same source joint perspective repeated actual readback and GPU owner")
        // Independent component failure cannot rescue or silently green an
        // otherwise coincidentally stable two-frame original readback.
        if let coldSceneFailure{throw Failure(coldSceneFailure)}
        if let componentFailure{throw Failure(componentFailure)}
        let sceneOnly=Completion<Bool>()
        try require(try stage.sceneryOnlyChaseForMetalTest(initialView,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:sceneOnly.set)==true,"actual same private scene-only control")
        try require(try sceneOnly.wait(),"actual scene-only completed")
        let scene=try readback(landscape,device:device,queue:queue),colorChanged=changed(full.color,scene.color),depthChanged=changed(full.depth,scene.depth)
        try require(colorChanged>100 && depthChanged>100 && colorChanged<landscape.width*landscape.height/2 && depthChanged<landscape.width*landscape.height/2,"actual stock car visible with depth over same actual terrain/Palm; no different clear")
        let (seed,_)=try render(initialView,landscape,uniform),failed=Completion<CityPracticeStage.MetalCompletion>()
        let frozen=stage.readout
        stage.invalidateNextMetalSceneForTest()
        do{_=try stage.submitChaseMetal(initialView,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:failed.set);throw Failure("stale actual shared partial command committed")}
        catch CityVehicleDrawError.staleAfterScene{}
        try require(try readback(landscape,device:device,queue:queue)==seed && !failed.received && stage.readout==frozen,"actual stale-after-scene discarded private uncommitted command; both real target readbacks unchanged")
        try stale(initialView,landscape);try stale(foreign,landscape)
        let refreshed=try sample(stage,landscape)
        landscape.descriptor.colorAttachments[0].loadAction = .load
        do{_=try stage.submitChaseMetal(refreshed,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:failed.set);throw Failure("invalid actual pass attachment admitted")}
        catch CityVehicleDrawError.invalidPass{}
        landscape.descriptor.colorAttachments[0].loadAction = .clear
        try require(try readback(landscape,device:device,queue:queue)==seed && !failed.received,"invalid real pass produces no scene or clear")
        let (_,refreshedReceipt)=try render(refreshed,landscape,uniform)
        try require(refreshedReceipt.ownerID==owner && refreshedReceipt.vehicle.ownerID==first.vehicle.ownerID,"same-tick sample does not allocate geometry")
        let portraitView=try sample(stage,portrait),(_,portraitReceipt)=try render(portraitView,portrait,portraitUniform)
        try require(portraitReceipt.ownerID==owner && portraitReceipt.vehicle.ownerID==first.vehicle.ownerID,"actual portrait drawable uses same real resource pair")
        try stale(refreshed,landscape)
        // Actual old sector and new shared perspective use the same pair.
        let fixedFrame=try need(stage.sampleVehiclePose(need(stage.frame(reducedMotion:true),"actual fixed sector scene"),displaySeconds:0),"actual fixed sector pose")
        try stale(portraitView,portrait)
        let fixedBox=Completion<CityPracticeStage.MetalCompletion>()
        let fixed=try need(stage.submitVehicleMetal(fixedFrame,sourceUniform:fixedDry,width:512,height:512,descriptor:square.descriptor,completion:fixedBox.set),"actual existing sector pass reuses Chase-installed pair")
        try require(try fixedBox.wait().completed && fixed.ownerID==owner && fixed.vehicle.ownerID==first.vehicle.ownerID,"same native resource pair across real fixed and Chase submits")
        do{_=try sample(stage,landscape,reset:false);throw Failure("fixed→Chase unobserved camera interval accepted")}
        catch CityChaseError.resetRequired{}
        let again=try sample(stage,landscape),(_,againReceipt)=try render(again,landscape,uniform)
        try require(againReceipt.ownerID==owner && againReceipt.vehicle.ownerID==first.vehicle.ownerID,"new explicit source cut reuses both actual owners")
        // Hold one actual queued command while switching lane and restarting.
        // It must block another real sector command and new resource install.
        let event=try need(device.makeSharedEvent(),"actual shared-event flight gate"),block=try need(queue.makeCommandBuffer(),"actual queue blocker")
        block.encodeWaitForEvent(event,value:1);block.commit();defer{event.signaledValue=1}
        let delayed=Completion<CityPracticeStage.MetalCompletion>()
        let pending=try need(stage.submitChaseMetal(again,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:delayed.set),"actual pending shared command")
        let whilePending=try need(stage.sampleVehiclePose(need(stage.frame(reducedMotion:true),"actual fixed scene while Chase in flight"),displaySeconds:0),"actual fixed pose while Chase in flight")
        do{_=try stage.submitVehicleMetal(whilePending,sourceUniform:fixedDry,width:512,height:512,descriptor:square.descriptor,completion:failed.set);throw Failure("different lane bypassed one actual outstanding GPU command")}
        catch CityStageError.gpuBusy{}
        try stage.restart();let restarted=try sample(stage,landscape)
        do{_=try install(restarted,landscape,uniform);throw Failure("new owner allocated before old shared command drained")}
        catch CityStageError.gpuBusy{}
        event.signaledValue=1
        let done=try delayed.wait()
        try require(done.completed && done.id==pending.id && stage.readout.snapshot.ticks==0 && !failed.received,"old completion belongs only to original submitted command")
        try stale(again,landscape)
        let newID=try need(install(restarted,landscape,uniform),"new actual fresh pair after drain"),(_,newReceipt)=try render(restarted,landscape,uniform)
        try require(newID != owner && newReceipt.ownerID==newID && newReceipt.vehicle.ownerID != first.vehicle.ownerID,"fresh independent pose-owned resources after old drain")
        try stage.retire();try stale(restarted,landscape);try other.retire()
        print("CITY_STAGE_ACTUAL_SHARED_CHASE_METAL_PASS sourceView=landscape+portrait carChangedColorPixels=\(colorChanged) carChangedDepthPixels=\(depthChanged) samePrivatePair=1 stalePartialUncommitted=1 oneInFlightAcrossLanes=1 actualSharedEncoder=1; offscreen macOS only, not physical iPhone")
    }
}
