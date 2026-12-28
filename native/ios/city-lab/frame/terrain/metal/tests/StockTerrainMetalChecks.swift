import Foundation
import Metal

/// Actual standalone Apple Metal gate. CPU probe/source receipt is not a
/// replacement for this real drawing/readback; each stock-material image
/// draws all original native-packed source patch meshes.
@main enum StockTerrainMetalChecks {
    static let size=512
    static func render(device:MTLDevice,queue:MTLCommandQueue,owner:NativeCityStockTerrainMetal,plan:CityStockTerrainDrawPlan)throws->Data {
        func texture(_ format:MTLPixelFormat)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            return device.makeTexture(descriptor:d)
        }
        let row=(size*4+255)/256*256
        guard let color=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float),let target=device.makeBuffer(length:row*size,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw CityStockTerrainError.gpu}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw CityStockTerrainError.gpu}
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(size),height:Double(size),znear:0,zfar:1))
        let receipt=try owner.draw(e,plan:plan)
        try StockTerrainFixture.require(receipt.patchIDs==plan.patchIDs && receipt.patchIDs.count==16 && receipt.indices==28824 && receipt.meshBytes==68508 && receipt.textureBaseBytes==5430080 && receipt.drawConstantBytes==1280,"actual packed ground draw receipt")
        e.endEncoding()
        guard let blit=command.makeBlitCommandEncoder()else{throw CityStockTerrainError.gpu}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:size,height:size,depth:1),to:target,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*size)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try StockTerrainFixture.require(command.status == .completed,"actual terrain Metal command failed: \(String(describing:command.error))")
        let bytes=Data(bytes:target.contents(),count:row*size)
        var hues=Set<Int>(),interior=0
        for y in 1..<(size-1){for x in 1..<(size-1){let i=y*row+x*4
            try StockTerrainFixture.require(bytes[i+3]==255,"actual interior coverage/seam crack at \(x),\(y)")
            hues.insert(Int(bytes[i]) | (Int(bytes[i+1])<<8) | (Int(bytes[i+2])<<16));interior+=1
        }}
        try StockTerrainFixture.require(hues.count>32,"actual procedural source fragment has varied color")
        print("CITY_STOCK_ACTUAL_DRAW interiorPixels=\(interior) distinctRGB=\(hues.count) patchIDs=\(receipt.patchIDs)")
        return bytes
    }
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==5,"terrain fixtures / texture package / source oracle / actual metallib")
        let pack=try StockTerrainFixture.loadPack(URL(fileURLWithPath:a[1])),textures=try StockTerrainFixture.loadTextures(pack,URL(fileURLWithPath:a[2]))
        let f=try JSONDecoder().decode(StockTerrainFixture.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try f.validate(pack,textures)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw CityStockTerrainError.gpu}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:a[4])),owner=try NativeCityStockTerrainMetal(device:device,queue:queue,library:lib,pack:pack,textures:textures)
        var images=[String:Data](),maxProbe:Float=0
        for frame in f.frames {
            let u=try CityStockTerrainUniforms(frame.uniform),points=frame.probes.map{SIMD4<Float>($0.p)}
            let values=try owner.probe(device:device,queue:queue,points:points,uniform:u)
            try StockTerrainFixture.require(values.count==frame.probes.count,"actual source GPU numeric probe count")
            for (p,value) in zip(frame.probes,values){for (a,b) in zip(value,p.expected){let error=abs(a-b);maxProbe=max(maxProbe,error);try StockTerrainFixture.require(a.isFinite && error<=0.004,"source component GPU mismatch \(frame.name) \(p.p) got \(value) expected \(p.expected)")}}
            let plan=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,171,188,189],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)
            images[frame.name]=try render(device:device,queue:queue,owner:owner,plan:plan)
        }
        guard let dry=images["dry"],let wet=images["wet"],let mist=images["mist"]else{throw CityStockTerrainError.gpu}
        func changed(_ a:Data,_ b:Data)->Int {
            var n=0;for i in stride(from:0,to:a.count,by:4){if (0..<3).contains(where:{abs(Int(a[i+$0])-Int(b[i+$0]))>=2}){n+=1}};return n
        }
        let wetCount=changed(dry,wet),mistCount=changed(dry,mist)
        try StockTerrainFixture.require(wetCount>100 && mistCount>100,"actual stock wetness and haze must affect original rendered ground")
        print("CITY_STOCK_ACTUAL_METAL_PASS frames=3 sourceComponentProbes=69 maxAbsolute=\(maxProbe) wetChanged=\(wetCount) mistChanged=\(mistCount); no full WebGL pixel equivalence or phone performance claim")
    }
}
