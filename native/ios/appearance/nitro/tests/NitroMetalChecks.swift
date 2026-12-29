import Foundation
import Metal

private struct Reference: Decodable { let dimension: Int; let glslSHA256: String; let rle: [[[Int]]] }
@main private struct NitroMetalChecks {
    enum Failure: Error { case noDevice, failed }
    static func main() throws {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else { throw Failure.noDevice }
        let source = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
        let ref = try JSONDecoder().decode(Reference.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2])))
        guard ref.dimension == 64, ref.rle.count == 4,
              ref.glslSHA256 == "94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981" else { throw Failure.failed }
        // Texture row zero matches OpenGL's bottom scanline; do not compare a
        // Y-reflected heart or asymmetric highlight to its source.
        let driver = """
        vertex HighwayNitroOrnamentVaryings nitroOracleVertex(uint id [[vertex_id]]) {
          float2 p=id==0 ? float2(-1,-1) : id==1 ? float2(3,-1) : float2(-1,3);
          return {float4(p,0,1),float2(p.x,-p.y),float3(1,0,0)};
        }
        """
        let library = try device.makeLibrary(source: source + "\n" + driver, options: nil)
        let desc = MTLRenderPipelineDescriptor()
        desc.vertexFunction = library.makeFunction(name: "nitroOracleVertex")
        desc.fragmentFunction = library.makeFunction(name: "highwayNitroOrnament")
        desc.colorAttachments[0].pixelFormat = .rgba8Unorm
        let pipeline = try device.makeRenderPipelineState(descriptor: desc)
        let n = ref.dimension, length = n*n*4
        let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm,width:n,height:n,mipmapped:false)
        td.storageMode = .private; td.usage = .renderTarget
        guard let target = device.makeTexture(descriptor: td),
              let output = device.makeBuffer(length:length, options:.storageModeShared) else { throw Failure.failed }
        var maxError = 0, total = 0
        for shape in 1...4 {
            var reference = [Int]()
            for pair in ref.rle[shape-1] {
                guard pair.count==2, pair[0]>0, pair[0]<=n*n-reference.count, (0...255).contains(pair[1]) else { throw Failure.failed }
                reference += Array(repeating: pair[1], count: pair[0])
            }
            guard reference.count==n*n, let cmd=queue.makeCommandBuffer() else { throw Failure.failed }
            let rp = MTLRenderPassDescriptor()
            rp.colorAttachments[0].texture=target; rp.colorAttachments[0].loadAction = .clear
            // Nonzero green detects missing/partial draws.
            rp.colorAttachments[0].clearColor = .init(red:0,green:1,blue:0,alpha:1); rp.colorAttachments[0].storeAction = .store
            guard let enc=cmd.makeRenderCommandEncoder(descriptor:rp) else { throw Failure.failed }
            enc.setRenderPipelineState(pipeline); var code=UInt32(shape)
            enc.setFragmentBytes(&code,length:4,index:0)
            enc.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);enc.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder() else { throw Failure.failed }
            blit.copy(from:target,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),
                      sourceSize:.init(width:n,height:n,depth:1),to:output,destinationOffset:0,
                      destinationBytesPerRow:n*4,destinationBytesPerImage:length); blit.endEncoding()
            cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed else { throw Failure.failed }
            let bytes=output.contents().assumingMemoryBound(to:UInt8.self)
            for i in reference.indices {
                let err=abs(Int(bytes[i*4])-reference[i]);maxError=max(maxError,err);total += 1
                guard err <= 2, bytes[i*4+1]==0, bytes[i*4+2]==0, bytes[i*4+3]==0 else {
                    print("Mismatch shape",shape,"at",i,"expected",reference[i],"got",bytes[i*4],"error",err);throw Failure.failed
                }
            }
        }
        print("NITRO_ORNAMENT_METAL_PASS device=\(device.name) pixels=\(total) maxRedLSB=\(maxError) fourSourceShapes=true gameplay=false")
    }
}
