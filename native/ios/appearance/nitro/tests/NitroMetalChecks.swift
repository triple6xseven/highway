import Foundation
import Metal

private struct Reference: Decodable { let dimension: Int; let glslSHA256: String; let rle: [[[Int]]] }
@main private struct NitroMetalChecks {
    enum Failure: Error { case noDevice, failed(String) }
    static func main() throws {
        guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else { throw Failure.noDevice }
        let source = try String(contentsOfFile: CommandLine.arguments[1], encoding: .utf8)
        let ref = try JSONDecoder().decode(Reference.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2])))
        guard ref.dimension == 64, ref.rle.count == 4,
              ref.glslSHA256 == "94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981" else { throw Failure.failed("reference header or source fingerprint") }
        // Texture row zero matches OpenGL's bottom scanline; do not compare a
        // Y-reflected heart or asymmetric highlight to its source.
        let driver = """
        vertex HighwayNitroOrnamentVaryings nitroOracleVertex(uint id [[vertex_id]]) {
          float2 p=id==0 ? float2(-1,-1) : id==1 ? float2(3,-1) : float2(-1,3);
          return {float4(p,0,1),float2(p.x,-p.y),float3(1,0,0)};
        }
        vertex HighwayNitroOrnamentVaryings nitroOracleQuadVertex(uint id [[vertex_id]]) {
          const float2 corners[6]={float2(-1,-1),float2(1,-1),float2(-1,1),
                                   float2(-1,1),float2(1,-1),float2(1,1)};
          float2 p=corners[id];
          return {float4(p,0,1),float2(p.x,-p.y),float3(1,0,0)};
        }
        """
        let library = try device.makeLibrary(source: source + "\n" + driver, options: nil)
        let desc = MTLRenderPipelineDescriptor()
        desc.vertexFunction = library.makeFunction(name: "nitroOracleVertex")
        desc.fragmentFunction = library.makeFunction(name: "highwayNitroOrnament")
        desc.colorAttachments[0].pixelFormat = .rgba8Unorm
        let pipeline = try device.makeRenderPipelineState(descriptor: desc)
        desc.vertexFunction = library.makeFunction(name: "nitroOracleQuadVertex")
        let quad = try device.makeRenderPipelineState(descriptor: desc)
        let n = ref.dimension, length = n*n*4
        let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm,width:n,height:n,mipmapped:false)
        td.storageMode = .private; td.usage = .renderTarget
        guard let target = device.makeTexture(descriptor: td),
              let output = device.makeBuffer(length:length, options:.storageModeShared) else { throw Failure.failed("GPU texture/buffer allocation") }
        var maxError = 0, total = 0, partialPixels=0, clearPixels=0
        for shape in 1...4 {
            var reference = [Int]()
            for pair in ref.rle[shape-1] {
                guard pair.count==2, pair[0]>0, pair[0]<=n*n-reference.count, (0...255).contains(pair[1]) else { throw Failure.failed("invalid RLE shape \(shape)") }
                reference += Array(repeating: pair[1], count: pair[0])
            }
            // Full original triangle, actual two-triangle ornament quad,
            // then odd scissor edges exercising partial raster quads.
            for pass in 0..<3 {
                guard reference.count==n*n, let cmd=queue.makeCommandBuffer() else { throw Failure.failed("RLE length or command buffer shape \(shape)") }
                let rp = MTLRenderPassDescriptor()
                rp.colorAttachments[0].texture=target; rp.colorAttachments[0].loadAction = .clear
                // Nonzero green detects missing/partial draws.
                rp.colorAttachments[0].clearColor = .init(red:0,green:1,blue:0,alpha:1); rp.colorAttachments[0].storeAction = .store
                guard let enc=cmd.makeRenderCommandEncoder(descriptor:rp) else { throw Failure.failed("render encoder shape \(shape)") }
                enc.setRenderPipelineState(pass==0 ? pipeline:quad); var code=UInt32(shape)
                if pass==2{enc.setScissorRect(.init(x:7,y:9,width:49,height:45))}
                enc.setFragmentBytes(&code,length:4,index:0)
                enc.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:pass==0 ? 3:6);enc.endEncoding()
                guard let blit=cmd.makeBlitCommandEncoder() else { throw Failure.failed("blit encoder shape \(shape)") }
                blit.copy(from:target,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),
                          sourceSize:.init(width:n,height:n,depth:1),to:output,destinationOffset:0,
                          destinationBytesPerRow:n*4,destinationBytesPerImage:length); blit.endEncoding()
                cmd.commit();cmd.waitUntilCompleted()
                guard cmd.status == .completed else { throw Failure.failed("GPU command shape \(shape), status \(cmd.status.rawValue), error \(String(describing:cmd.error))") }
                let bytes=output.contents().assumingMemoryBound(to:UInt8.self)
                var count=0,otherChannels=0,shapeError=0,mirroredError=0
                var first="none"
                for i in reference.indices {
                    let x=i%n,y=i/n
                    if pass==2 && !(x>=7 && x<56 && y>=9 && y<54) {
                        guard bytes[i*4]==0,bytes[i*4+1]==255,bytes[i*4+2]==0,bytes[i*4+3]==255 else{
                            throw Failure.failed("scissor leaked at shape \(shape), pixel \(i)")
                        }
                        clearPixels+=1;continue
                    }
                    let red=Int(bytes[i*4]),err=abs(red-reference[i])
                    maxError=max(maxError,err);shapeError=max(shapeError,err);total += 1
                    if pass==2{partialPixels+=1}
                    let flipped=(n-1-i/n)*n+i%n
                    mirroredError=max(mirroredError,abs(red-reference[flipped]))
                    let other=bytes[i*4+1] != 0 || bytes[i*4+2] != 0 || bytes[i*4+3] != 0
                    if other{otherChannels+=1}
                    if err>2 || other{
                        if count==0{first="at \(i), expected red \(reference[i]), got RGBA \(bytes[i*4]),\(bytes[i*4+1]),\(bytes[i*4+2]),\(bytes[i*4+3])"}
                        count+=1
                    }
                }
                // Stderr is unbuffered even when Swift reports fatal top-level
                // errors. Keep the existing every-pixel + channel gate intact.
                let evidence="NITRO_METAL_SHAPE device=\(device.name) shape=\(shape) pass=\(pass) errors=\(count) maxLSB=\(shapeError) mirroredMaxLSB=\(mirroredError) otherChannels=\(otherChannels) first=\(first)"
                FileHandle.standardError.write(Data((evidence+"\n").utf8))
                guard count==0 else{throw Failure.failed(evidence)}
            }
        }
        guard total==4*(2*n*n+49*45),partialPixels==4*49*45,clearPixels==4*(n*n-49*45) else{throw Failure.failed("raster scope count")}
        print("NITRO_ORNAMENT_METAL_PASS device=\(device.name) pixels=\(total) partialPixels=\(partialPixels) clearPixels=\(clearPixels) maxRedLSB=\(maxError) fourSourceShapes=true gameplay=false")
    }
}
