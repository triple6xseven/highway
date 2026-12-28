import Foundation
import Metal

/// Actual Apple-only compute plus original indexed stock terrain fragment
/// draw at captured genuine source Chase dimensions/eye/clip. The synthetic
/// historical-clamp image is a negative control; never a runtime fallback.
@main enum ClearSubmergedMetalChecks {
    struct Image {let color,depth:Data;let row,width,height:Int;let receipt:NativeCityStockTerrainMetal.Receipt}
    static func render(device:MTLDevice,queue:MTLCommandQueue,owner:NativeCityStockTerrainMetal,row:ClearSubmergedFixture.Row,plan:CityStockTerrainDrawPlan)throws->Image {
        let width=row.width,height=row.height,stride=(width*4+255)/256*256,count=stride*height
        func texture(_ format:MTLPixelFormat)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            return device.makeTexture(descriptor:d)
        }
        guard let color=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float),let c=device.makeBuffer(length:count,options:.storageModeShared),let z=device.makeBuffer(length:count,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw CityStockTerrainError.gpu}
        // Row padding is not image evidence. Initialize it before readback
        // so bytewise depth comparison is only affected by actual samples.
        _=c.contents().initializeMemory(as:UInt8.self,repeating:0,count:count);_=z.contents().initializeMemory(as:UInt8.self,repeating:0,count:count)
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw CityStockTerrainError.gpu}
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
        let receipt=try owner.draw(e,plan:plan);e.endEncoding()
        guard let blit=command.makeBlitCommandEncoder()else{throw CityStockTerrainError.gpu}
        for (src,dst) in [(color,c),(depth,z)] {blit.copy(from:src,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:width,height:height,depth:1),to:dst,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:count)}
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try StockTerrainFixture.require(command.status == .completed,"actual terrain fragment draw/readback \(String(describing:command.error))")
        try StockTerrainFixture.require(receipt.patchIDs==plan.patchIDs&&receipt.patchIDs.count==16&&receipt.indices==28824&&receipt.meshBytes==68508&&receipt.textureBaseBytes==5430080&&receipt.drawConstantBytes==1280,"actual unchanged packed source terrain draw")
        return .init(color:Data(bytes:c.contents(),count:count),depth:Data(bytes:z.contents(),count:count),row:stride,width:width,height:height,receipt:receipt)
    }
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==6,"terrain fixtures / authentic texture package / stock source oracle / clear source tape / actual metallib")
        let pack=try StockTerrainFixture.loadPack(URL(fileURLWithPath:a[1])),textures=try StockTerrainFixture.loadTextures(pack,URL(fileURLWithPath:a[2]))
        let stock=try JSONDecoder().decode(StockTerrainFixture.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])));try stock.validate(pack,textures)
        let fixture=try ClearSubmergedFixture.load(URL(fileURLWithPath:a[4])),uniforms=try fixture.validateHost()
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw CityStockTerrainError.gpu}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:a[5]))
        guard let function=lib.makeFunction(name:"cityClearSubmergedSourceProbe"),lib.device === device else{throw CityStockTerrainError.gpu}
        let pipeline=try device.makeComputePipelineState(function:function),vectors=uniforms.flatMap(\.vectors)
        guard vectors.count*16==uniforms.count*CityStockTerrainUniforms.byteCount,
              let input=vectors.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),let result=device.makeBuffer(length:uniforms.count*16,options:.storageModeShared),let command=queue.makeCommandBuffer(),let e=command.makeComputeCommandEncoder()else{throw CityStockTerrainError.gpu}
        e.setComputePipelineState(pipeline);e.setBuffer(input,offset:0,index:0);e.setBuffer(result,offset:0,index:1)
        var count=UInt32(uniforms.count);e.setBytes(&count,length:4,index:2)
        e.dispatchThreads(MTLSize(width:uniforms.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:Swift.min(uniforms.count,pipeline.threadExecutionWidth),height:1,depth:1))
        e.endEncoding();command.commit();command.waitUntilCompleted()
        try StockTerrainFixture.require(command.status == .completed,"actual GPU source expression compute/readback \(String(describing:command.error))")
        let raw=result.contents().bindMemory(to:SIMD4<Float>.self,capacity:uniforms.count);var maximum:Float=0,clampMinimum=Float.infinity
        for i in fixture.rows.indices {
            let row=fixture.rows[i],value=raw[i]
            for k in 0..<3 {let error=abs(value[k]-row.expected[k]);maximum=Swift.max(maximum,error);clampMinimum=Swift.min(clampMinimum,abs(value[k]-row.clampBase[k]));try StockTerrainFixture.require(value[k].isFinite&&error<=2e-7,"actual source extracted shader expression at genuine row \(row.trace)/\(row.tick)")}
            try StockTerrainFixture.require(value.w==0&&value.x<row.clampBase[0]&&value.y>row.clampBase[1]&&value.z<row.clampBase[2],"actual GPU caustics inactive; genuine source blend not historical clamp")
        }
        try StockTerrainFixture.require(clampMinimum>2e-7,"actual GPU source blend distinguishable from historical clamp for every row")
        // Source sample at the maximum actual atmosphere word in each
        // independently generated original east-seam orientation. Use the
        // authentic original perspective clip, not a synthetic flat mesh.
        let owner=try NativeCityStockTerrainMetal(device:device,queue:queue,library:lib,pack:pack,textures:textures)
        var changedTotal=0,coverageTotal=0,maximumCode=0
        for name in ["east-seam/landscape","east-seam/portrait"] {
            guard let row=fixture.rows.filter({$0.trace==name}).max(by:{$0.uniform[12][2]<$1.uniform[12][2]}),row.uniform[12][2]==CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged else{throw CityStockTerrainError.source}
            let clip=(0..<4).map{Array(row.clip[$0*4..<$0*4+4])},actual=try CityStockTerrainUniforms.clearHeliosChase(row.uniform)
            var clamped=row.uniform;clamped[12][2]=0.01;let negative=try CityStockTerrainUniforms(clamped)
            func plan(_ u:CityStockTerrainUniforms)throws->CityStockTerrainDrawPlan {try .init(pack:pack,ownerTiles:CityTileGrid.scopeIDs,nearX:row.near[0],nearZ:row.near[1],clip:clip,uniform:u)}
            let full=try render(device:device,queue:queue,owner:owner,row:row,plan:plan(actual)),old=try render(device:device,queue:queue,owner:owner,row:row,plan:plan(negative))
            try StockTerrainFixture.require(full.depth==old.depth&&full.receipt.patchIDs==old.receipt.patchIDs,"submerged color only; exact actual depth/geometry retained")
            var coverage=0,changed=0
            for y in 0..<full.height {for x in 0..<full.width {let p=y*full.row+x*4
                try StockTerrainFixture.require(full.color[p+3]==old.color[p+3],"stock material cannot change actual ground coverage")
                if full.color[p+3]>0 {coverage+=1;let d=(0..<3).map{abs(Int(full.color[p+$0])-Int(old.color[p+$0]))}.max()!;maximumCode=Swift.max(maximumCode,d);if d>0{changed+=1}}
            }}
            try StockTerrainFixture.require(coverage>1000,"actual original Chase indexed ground coverage")
            coverageTotal+=coverage;changedTotal+=changed
            print("CITY_CLEAR_SUBMERGED_ACTUAL_DRAW \(name) sourceTick=\(row.tick) covered=\(coverage) changedVsLegacyClamp=\(changed) exactDepth=true")
        }
        try StockTerrainFixture.require(changedTotal>0&&coverageTotal>2000,"actual original production fragment differs from historical clamp at genuine source camera poses")
        print("CITY_CLEAR_SUBMERGED_ACTUAL_METAL_PASS sourceRows=125 maxBlendAbsolute=\(maximum) minClampDifference=\(clampMinimum) sourceDraws=2 clampControls=2 changedPixels=\(changedTotal) maxDisplayCodeDifference=\(maximumCode); no full WebGL equivalence or phone FPS claim")
    }
}
