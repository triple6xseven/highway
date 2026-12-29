import Foundation
#if canImport(Metal)
import Metal
#endif
struct HaloCase: Decodable{
    let vehicle:Int,brake:Double,coverage:Double,glClipFromModel:[Float],background:[Int],visible:Int,samples:[[Int]]
}
struct HaloSource: Decodable {
    let schema:Int,width:Int,height:Int,sourceTree:String,threeRevision:String,renderer:String,cases:[HaloCase]
}
@main struct FleetLampChecks {
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let src=try JSONDecoder().decode(HaloSource.self,from:FleetStockFiles.read(url:URL(fileURLWithPath:CommandLine.arguments[2]),limit:512*1024))
        precondition(src.schema==1 && src.width==192 && src.height==64 && src.threeRevision=="187" && src.cases.count==128 && src.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf")
        let groups=Dictionary(grouping:src.cases,by:{$0.vehicle})
        precondition(Set(groups.keys)==Set((0..<33).filter{$0 != 31}))
        var refusals=0,probes=0
        func refuse(_ fn:()throws->Void){do{try fn();fatalError("accepted unsupported input")}catch{refusals+=1}}
        for (id,rows) in groups {
            precondition(rows.count==4 && rows.map(\.brake)==[0,1,0.3,1] && rows.map(\.coverage)==[1,1,0.5,0])
            for r in rows{
                let opacity=try FleetLampParameters.opacity(vehicleID:id,brake:r.brake,coverage:r.coverage)
                precondition(opacity>=0 && opacity<=1 && (opacity==0)==(r.visible==0))
                _=try FleetLampMatrix(glClipFromLocal:r.glClipFromModel)
                precondition(r.background.count==4 && r.samples.count==(opacity==0 ? 2:26))
                for p in r.samples{
                    precondition(p.count==6 && (0..<192).contains(p[0]) && (0..<64).contains(p[1]) && p.dropFirst(2).allSatisfy{(0...255).contains($0)})
                    probes+=1
                }
            }
        }
        for id in [-1,31,33]{refuse{_=try FleetLampParameters.opacity(vehicleID:id,brake:0,coverage:1)}}
        for v in [-1.0,1.01,Double.infinity,Double.nan]{
            refuse{_=try FleetLampParameters.opacity(vehicleID:0,brake:v,coverage:1)}
            refuse{_=try FleetLampParameters.opacity(vehicleID:0,brake:1,coverage:v)}
        }
        refuse{_=try FleetLampMatrix(glClipFromLocal:[])};refuse{_=try FleetLampMatrix(glClipFromLocal:Array(repeating:Float.nan,count:16))}
        precondition(probes==2560 && MemoryLayout<FleetLampMatrix>.stride==64)
        print("FLEET_HALO_HOST_PASS cases=128 probes=2560 refusals=\(refusals) matrixBytes=64")
        #if canImport(Metal) && canImport(CryptoKit)
        guard CommandLine.arguments.count==4 else{return}
        let source=try String(contentsOfFile:CommandLine.arguments[3],encoding:.utf8)
        guard let dev=MTLCreateSystemDefaultDevice(),let queue=dev.makeCommandQueue() else{throw FleetStockError.upload}
        let lib=try dev.makeLibrary(source:source,options:nil),fleet=try FleetStockMetal(directory:dir,device:dev)
        let pass=try FleetStockLampMetal(device:dev,library:lib,colorFormat:.rgba8Unorm,depthFormat:.depth32Float)
        let w=src.width,h=src.height
        func texture(_ fmt:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            guard let t=dev.makeTexture(descriptor:d) else{throw FleetStockError.upload}
            return t
        }
        let color=try texture(.rgba8Unorm),depth=try texture(.depth32Float)
        guard let readback=dev.makeBuffer(length:w*h*4,options:.storageModeShared) else{throw FleetStockError.upload}
        var maxRGB=0,maxAlpha=0,frames=0,quiet=0,depthBlocked=0
        func draw(_ row:HaloCase,_ depthClear:Double)throws{
            let car=try fleet.prepare(vehicleID:row.vehicle)
            let rp=MTLRenderPassDescriptor()
            // These are actual WebGL target clear bytes; browser premultiplied
            // clear rules do not change the physically stored background.
            let bg=row.background.map{Double($0)/255}
            rp.colorAttachments[0].texture=color;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
            rp.colorAttachments[0].clearColor=MTLClearColor(red:bg[0],green:bg[1],blue:bg[2],alpha:bg[3])
            rp.depthAttachment.texture=depth;rp.depthAttachment.loadAction = .clear;rp.depthAttachment.storeAction = .dontCare;rp.depthAttachment.clearDepth=depthClear
            guard let cm=queue.makeCommandBuffer(),let e=cm.makeRenderCommandEncoder(descriptor:rp) else{throw FleetStockError.upload}
            let drew=try pass.encode(e,car:car,glClipFromLamp:FleetLampMatrix(glClipFromLocal:row.glClipFromModel),brake:row.brake,coverage:row.coverage)
            precondition(drew == (row.coverage>0));e.endEncoding()
            guard let blit=cm.makeBlitCommandEncoder() else{throw FleetStockError.upload}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),
                      to:readback,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:w*h*4)
            blit.endEncoding();cm.commit();cm.waitUntilCompleted();guard cm.status == .completed else{throw FleetStockError.upload}
            let b=readback.contents().assumingMemoryBound(to:UInt8.self)
            func checkBackground(){
                for i in 0..<w*h {for k in 0..<4{precondition(Int(b[i*4+k])==row.background[k])}}
            }
            if depthClear==0{checkBackground();depthBlocked+=1;return}
            if row.coverage==0{checkBackground();quiet+=1}
            for p in row.samples{
                let off=4*((h-1-p[1])*w+p[0]) // WebGL bottom-up vs Metal top-down readback
                for k in 0..<4{
                    let err=abs(Int(b[off+k])-p[k+2])
                    if k==3{maxAlpha=max(maxAlpha,err)}else{maxRGB=max(maxRGB,err)}
                    precondition(err<=3,"cross-API pixel mismatch vehicle \(row.vehicle), (\(p[0]),\(p[1])) channel \(k): \(b[off+k]) vs \(p[k+2])")
                }
            }
            frames+=1
        }
        for row in src.cases{try draw(row,1);if row.brake==1 && row.coverage==1 {try draw(row,0)}}
        print("FLEET_HALO_ACTUAL_METAL_PASS device=\(dev.name) sourceFrames=\(frames) samples=\(probes) maxRGBA8RGBError=\(maxRGB) maxRGBA8AlphaError=\(maxAlpha) depthOccludedFrames=\(depthBlocked) zeroCoverageFrames=\(quiet) scope=offscreen_linear_lamp_only")
        #endif
    }
}
