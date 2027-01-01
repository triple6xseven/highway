#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal
import CryptoKit

/// Isolated Apple offscreen controlled-original-source shader qualification.
/// No Stage, drawable, live presentation, player permit or product changes.
/// Actual GPU execution when run on Apple; not a physical iPhone benchmark.
private enum Fail:Error {case check(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.check(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T {guard let x=x else{throw Fail.check(what)};return x}
private func hash(_ x:Data)->String {SHA256.hash(data:x).map{String(format:"%02x",$0)}.joined()}
private struct Witness:Decodable {
    struct Model:Decodable {let color,vertices,indices:Int;let verticesSHA,indicesSHA:String}
    struct Row:Decodable {let id:Int;let words:[UInt32]}
    struct State:Decodable {let label:String,tick,width,height:Int;let material:[[Float]],glClip:[Double],batches:[[Row]]}
    let sourceRevision,sourceTree,packSHA:String,models:[Model],states:[State]
}
private struct Model {let vertexOffset,indexOffset,indexCount:Int}
private struct Output {let color,depth:Data;let calls,indices:Int;let gpuMs:Double?}
@main enum ParkedReefMetalSourceProbe {
    static func main()throws {
        let a=CommandLine.arguments;try need(a.count==6,"source.json, parked.bin, tide.bin, original native metallib, reef metallib")
        func bytes(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let source=try bytes(1),pack=try bytes(2),tide=try bytes(3)
        try need(hash(source)=="494f69e07d0686996dbd34695b65bd6939af48f3fb8d95091fde146000aaa2f5"&&hash(pack)=="8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2"&&hash(tide)==CityParkedReefUniformWords.tideSHA256,"authenticated source leaves")
        let witness=try JSONDecoder().decode(Witness.self,from:source)
        try need(witness.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6"&&witness.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1"&&witness.packSHA==hash(pack)&&witness.models.count==4&&witness.states.count==36,"original controlled packet header")
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"no actual Apple Metal GPU"),queue=try nonnil(device.makeCommandQueue(),"queue")
        let oldLib=try device.makeLibrary(URL:URL(fileURLWithPath:a[4])),newLib=try device.makeLibrary(URL:URL(fileURLWithPath:a[5]))
        func pipeline(_ lib:MTLLibrary,_ suffix:String)throws->MTLRenderPipelineState {
            let d=MTLRenderPipelineDescriptor()
            d.vertexFunction=try nonnil(lib.makeFunction(name:"highwayCityParked"+suffix+"Vertex"),"actual source entry vertex")
            d.fragmentFunction=try nonnil(lib.makeFunction(name:"highwayCityParked"+suffix+"Fragment"),"actual source entry fragment")
            d.rasterSampleCount=1;d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float
            return try device.makeRenderPipelineState(descriptor:d)
        }
        let old=try pipeline(oldLib,""),reef=try pipeline(newLib,"Reef")
        let depthDesc=MTLDepthStencilDescriptor();depthDesc.depthCompareFunction = .lessEqual;depthDesc.isDepthWriteEnabled=true
        let depthState=try nonnil(device.makeDepthStencilState(descriptor:depthDesc),"depth state")
        var cursor=8+40+64+2+63*49,vertices=Data(),indices=Data(),models=[Model]()
        for m in witness.models {
            let k=Int(pack[cursor]),n=Int(pack[cursor+1])+256*Int(pack[cursor+2]),ic=Int(pack[cursor+3])+256*Int(pack[cursor+4]);cursor+=5
            try need(k==m.color&&n==m.vertices&&ic==m.indices,"original mesh header")
            let vb=pack.subdata(in:cursor..<cursor+n*16);cursor+=n*16
            let ib=pack.subdata(in:cursor..<cursor+ic*2);cursor+=ic*2
            try need(hash(vb)==m.verticesSHA&&hash(ib)==m.indicesSHA,"original exact mesh ranges")
            models.append(.init(vertexOffset:vertices.count,indexOffset:indices.count,indexCount:ic));vertices.append(vb);indices.append(ib)
        }
        try need(cursor==pack.count&&vertices.count==2840*16&&indices.count==4260*2,"same original 4 stock meshes")
        func buffer(_ d:Data)throws->MTLBuffer{try d.withUnsafeBytes{b in try nonnil(device.makeBuffer(bytes:b.baseAddress!,length:b.count,options:.storageModeShared),"immutable mesh buffer")}}
        let vb=try buffer(vertices),ib=try buffer(indices)
        let texDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:192,height:192,mipmapped:true)
        texDesc.storageMode = .shared;texDesc.usage = [.shaderRead]
        let tideMap=try nonnil(device.makeTexture(descriptor:texDesc),"exact tide texture")
        try need(tideMap.mipmapLevelCount==8&&tide.count==192*192*4,"actual shared source tide ABI")
        tide.withUnsafeBytes{tideMap.replace(region:MTLRegionMake2D(0,0,192,192),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:192*4)}
        let initCmd=try nonnil(queue.makeCommandBuffer(),"texture init"),initBlit=try nonnil(initCmd.makeBlitCommandEncoder(),"texture mips")
        initBlit.generateMipmaps(for:tideMap);initBlit.endEncoding();initCmd.commit();initCmd.waitUntilCompleted()
        try need(initCmd.status == .completed,"exact tide mip initialization")
        let width=986,height=455,stride=((width*4+255)/256)*256,size=stride*height
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false);d.storageMode = .private;d.usage = [.renderTarget,.shaderRead]
            return try nonnil(device.makeTexture(descriptor:d),"offscreen target")
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let cb=try nonnil(device.makeBuffer(length:size,options:.storageModeShared),"color capture"),db=try nonnil(device.makeBuffer(length:size,options:.storageModeShared),"depth capture")
        func packed(_ buffer:MTLBuffer)->Data {
            var out=Data();out.reserveCapacity(width*height*4)
            let base=buffer.contents()
            for y in 0..<height{out.append(base.advanced(by:y*stride).assumingMemoryBound(to:UInt8.self),count:width*4)}
            return out
        }
        func render(_ p:MTLRenderPipelineState,_ s:Witness.State,_ new:Bool)throws->Output {
            try need(s.width==width&&s.height==height&&s.batches.count==4&&s.glClip.count==16&&s.material.count==16&&s.material.allSatisfy{$0.count==4},"actual original packet")
            let m=s.material.map{SIMD4<Float>($0)},clip=(0..<4).map{j in SIMD4<Float>(Float(s.glClip[j*4]),Float(s.glClip[j*4+1]),Float(s.glClip[j*4+2]),Float(s.glClip[j*4+3]))}
            let words=try CityParkedReefUniformWords.pack(clip:clip,material:m,width:width,height:height).vectors
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
            pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
            let cmd=try nonnil(queue.makeCommandBuffer(),"actual Metal frame"),e=try nonnil(cmd.makeRenderCommandEncoder(descriptor:pass),"shared pass")
            e.setRenderPipelineState(p);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setFrontFacing(.counterClockwise)
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
            words.withUnsafeBufferPointer{u in let n=new ? 160:144;e.setVertexBytes(u.baseAddress!,length:n,index:2);e.setFragmentBytes(u.baseAddress!,length:n,index:2)}
            if new{e.setFragmentTexture(tideMap,index:0)}
            var calls=0,total=0
            for (i,rows) in s.batches.enumerated() where !rows.isEmpty {
                try need(rows.allSatisfy{$0.words.count==16&&($0.id>=0&&$0.id<63)},"exact stable original instances")
                let matrices=rows.flatMap{$0.words}
                matrices.withUnsafeBufferPointer{u in e.setVertexBytes(u.baseAddress!,length:u.count*4,index:1)}
                e.setVertexBuffer(vb,offset:models[i].vertexOffset,index:0)
                e.drawIndexedPrimitives(type:.triangle,indexCount:models[i].indexCount,indexType:.uint16,indexBuffer:ib,indexBufferOffset:models[i].indexOffset,instanceCount:rows.count)
                calls+=1;total+=models[i].indexCount*rows.count
            }
            e.endEncoding()
            let blit=try nonnil(cmd.makeBlitCommandEncoder(),"actual readback buffer"),extent=MTLSize(width:width,height:height,depth:1)
            for (t,b) in [(color,cb),(depth,db)]{blit.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:extent,to:b,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:size)}
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted();try need(cmd.status == .completed,"actual command completed")
            let gpu=cmd.gpuEndTime>=cmd.gpuStartTime&&cmd.gpuStartTime>0 ? (cmd.gpuEndTime-cmd.gpuStartTime)*1000:nil
            return .init(color:packed(cb),depth:packed(db),calls:calls,indices:total,gpuMs:gpu)
        }
        var active=0,unchanged=0,changes=0,pixelWords=0,drawCalls=0,indicesTotal=0,gpuPairs=0
        for (i,s) in witness.states.enumerated() {
            // Alternating order minimizes directional warm-cache bias;
            // this is shader correctness proof, not gameplay GPU timing.
            let a:Output,b:Output
            if i%2==0{a=try render(old,s,false);b=try render(reef,s,true)}else{b=try render(reef,s,true);a=try render(old,s,false)}
            try need(a.depth==b.depth&&a.calls==b.calls&&a.indices==b.indices,"actual native old+new shared geometry/depth \\(s.label)")
            pixelWords+=width*height;drawCalls+=b.calls;indicesTotal+=b.indices
            var delta=0
            for j in Swift.stride(from:0,to:a.color.count,by:4){if a.color[j..<j+4] != b.color[j..<j+4]{delta+=1}}
            if s.material[12][3]<=0.01{try need(delta==0,"actual old dormant byte identical");unchanged+=1}else{try need(delta>0,"actual active original reef change");active+=1;changes+=delta}
            if a.gpuMs != nil && b.gpuMs != nil{gpuPairs+=1}
            print("PARKED_REEF_METAL_FRAME \\(s.label) depthEqual=true colorChanged=\\(delta) draws=\\(b.calls) indices=\\(b.indices) oldGPUms=\\(a.gpuMs.map(String.init(describing:)) ?? \"unavailable\") reefGPUms=\\(b.gpuMs.map(String.init(describing:)) ?? \"unavailable\")")
        }
        try need(active==28&&unchanged==8&&changes>1000&&pixelWords==16150680,"all original cases qualified on actual Apple GPU")
        print("PARKED_REEF_METAL_OFFSCREEN_PASS device=\\(device.name) frames=36 depthWords=\\(pixelWords) dry=\\(unchanged) active=\\(active) activeChanged=\\(changes) sameDrawCalls=\\(drawCalls) sameIndices=\\(indicesTotal) actualGPUPairs=\\(gpuPairs) drawable=false product=false")
    }
}
#endif
