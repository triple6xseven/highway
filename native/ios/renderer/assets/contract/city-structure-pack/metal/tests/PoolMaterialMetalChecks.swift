import Foundation
import Metal

/// Actual Apple stock opaque pool geometry/material draw gate. Source
/// triangle/material oracle is independent of this GPU encoder/readback.
@main struct PoolMaterialMetalChecks {
    static func render(device:MTLDevice,queue:MTLCommandQueue,owner:NativeHeliosPoolMetal,plan:HeliosPoolDrawPlan,size:Int)throws->Data {
        func texture(_ format:MTLPixelFormat)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            return device.makeTexture(descriptor:d)
        }
        let row=(size*4+255)/256*256
        guard let color=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float),let target=device.makeBuffer(length:row*size,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw HeliosPoolMaterialError.gpu}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw HeliosPoolMaterialError.gpu}
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(size),height:Double(size),znear:0,zfar:1))
        let receipt=try owner.draw(e,plan:plan)
        try PoolMaterialFixture.require(receipt.placementID==plan.placementID && receipt.tileID==170 && receipt.indices==864 && receipt.meshBytes==8352 && receipt.drawBytes==80 && receipt.translation==plan.translation && receipt.sourceModes==[0,2,4,7],"actual authenticated source draw receipt")
        e.endEncoding()
        guard let b=command.makeBlitCommandEncoder()else{throw HeliosPoolMaterialError.gpu}
        b.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:size,height:size,depth:1),to:target,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*size)
        b.endEncoding();command.commit();command.waitUntilCompleted()
        try PoolMaterialFixture.require(command.status == .completed,"actual pool Metal command failed: \(String(describing:command.error))")
        return Data(bytes:target.contents(),count:row*size)
    }
    static func differences(_ a:Data,_ b:Data)->Int {
        var n=0;for i in stride(from:0,to:a.count,by:4){if (0..<3).contains(where:{abs(Int(a[i+$0])-Int(b[i+$0]))>=2}){n+=1}};return n
    }
    static func main()throws {
        let args=CommandLine.arguments
        try PoolMaterialFixture.require(args.count==7,"source material fixture and actual Apple metallib")
        let f=try PoolMaterialFixture.Fixture(args);try f.source.validateHost(f.pack,f.rough)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw HeliosPoolMaterialError.gpu}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:args[6])),rough=try NativeHeliosPoolRoughMetal(device:device,queue:queue,field:f.rough),owner=try NativeHeliosPoolMetal(device:device,library:lib,pack:f.pack,rough:rough)
        let evidence=try owner.geometryEvidence(f.pack);try PoolMaterialFixture.require(evidence.count==2 && Set(evidence).count==2,"two immutable original GPU geometry buffers")
        var images=[String:Data](),numericMax:Float=0,pixelMax=0,modes=Set<Int>(),samples=0
        for frame in f.source.frames {
            let uniform=try HeliosPoolMaterialUniforms(frame.uniform)
            guard let plan=try HeliosPoolDrawPlan(pack:f.pack,ownerTiles:[170],playerX:frame.player[0],playerZ:frame.player[1],clip:frame.matrix,uniform:uniform)else{throw PoolMaterialFixture.Failure("missing source owner")}
            let probes=try owner.probe(device:device,queue:queue,values:frame.probes.map(\.values),uniform:uniform)
            try PoolMaterialFixture.require(probes.count==frame.probes.count,"actual numeric shader count")
            for (p,expected) in zip(probes,frame.probes){for (a,b) in zip(p,expected.expected){let error=abs(a-b);numericMax=max(numericMax,error);try PoolMaterialFixture.require(a.isFinite && error<=0.004,"actual numeric source shader mismatch \(frame.name): \(p) vs \(expected.expected)")}}
            let data=try render(device:device,queue:queue,owner:owner,plan:plan,size:f.source.size),row=(f.source.size*4+255)/256*256
            var visible=0,hues=Set<Int>()
            for i in stride(from:0,to:data.count,by:4){if data[i+3]==255{visible+=1;hues.insert(Int(data[i])|Int(data[i+1])<<8|Int(data[i+2])<<16)}}
            try PoolMaterialFixture.require(visible>10000 && visible<f.source.size*f.source.size && hues.count>32,"actual opaque authored pool silhouette/varied material")
            var maxFrame=0
            for s in frame.samples {
                let i=s.y*row+s.x*4,actual=[data[i+2],data[i+1],data[i],data[i+3]]
                try PoolMaterialFixture.require(actual[3]==255,"actual opaque source-covered pixel \(frame.name) mode \(s.kind)")
                // Independent source raster selects stable triangle interiors;
                // stone pixels are additionally constrained to LOD0 footprint.
                let tolerance=s.kind==4 ? 5:4
                for channel in 0..<3 {
                    let err=abs(Int(actual[channel])-Int(s.rgba[channel]));maxFrame=max(maxFrame,err);pixelMax=max(pixelMax,err)
                    try PoolMaterialFixture.require(err<=tolerance,"actual source stable pixel \(frame.name) mode \(s.kind) (\(s.x),\(s.y)): \(actual) vs \(s.rgba)")
                }
                modes.insert(s.kind);samples+=1
            }
            try PoolMaterialFixture.require(try owner.geometryEvidence(f.pack)==evidence,"same immutable GPU geometry across source frames")
            images[frame.name]=data
            print("HELIOS_POOL_ACTUAL_METAL_FRAME name=\(frame.name) stablePixels=\(frame.samples.count) opaquePixels=\(visible) max8bitRGBError=\(maxFrame)")
        }
        guard let dry=images["overhead-dry"],let wet=images["overhead-wet"],let later=images["overhead-water-later"],let oblique=images["oblique-dry"],let mist=images["oblique-mist"]else{throw HeliosPoolMaterialError.gpu}
        try PoolMaterialFixture.require(dry==wet,"stock source wet-only no invented water/stone PBR response")
        let animated=differences(dry,later),haze=differences(oblique,mist)
        try PoolMaterialFixture.require(animated>100 && haze>100 && modes==[0,2,4,7] && samples==212,"original clock shimmer/haze and all source material modes visibly verified")
        print("HELIOS_POOL_ACTUAL_METAL_PASS sourceModes=0,2,4,7 stablePixels=\(samples) numericMax=\(numericMax) pixelMax=\(pixelMax) animatedPixels=\(animated) hazePixels=\(haze) geometryBytes=8352; opaque stock source scope, not full scene or physical iPhone")
    }
}
