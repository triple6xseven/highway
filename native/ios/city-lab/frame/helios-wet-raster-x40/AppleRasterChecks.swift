import Foundation
import Metal

/// Test-only disposable actual Metal draw with RGBA16Float and depth32Float
/// readback. The app's material, frame, stage and rendering gates are never
/// imported or changed. Uses exactly the existing generated context shader.
private final class RasterGPU {
    let device:MTLDevice,queue:MTLCommandQueue
    let resource:CityTerrainVisualResource
    let vertices,indices:MTLBuffer
    let textures:[String:MTLTexture]
    let pipelines:[[MTLRenderPipelineState]]
    let depthState:MTLDepthStencilState
    init(_ resource:CityTerrainVisualResource,original:URL,negative:URL)throws{
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue() else{throw X40RasterError.gpu}
        device=d;queue=q;self.resource=resource
        func buffer(_ bytes:Data)throws->MTLBuffer{
            guard let b=bytes.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}) else{throw X40RasterError.gpu}
            return b
        }
        vertices=try buffer(resource.vertices);indices=try buffer(resource.indices)
        func texture(_ data:Data,_ w:Int,_ h:Int,_ format:MTLPixelFormat,_ mip:Bool)throws->MTLTexture{
            guard data.count==w*h*4 else{throw X40RasterError.layout}
            let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:mip)
            td.storageMode=d.hasUnifiedMemory ? .shared:.managed
            td.usage = .shaderRead
            guard let t=d.makeTexture(descriptor:td) else{throw X40RasterError.gpu}
            data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*4)}
            return t
        }
        var values=["heightField":try texture(resource.heightField,720,720,.r32Float,false)]
        for field in resource.textures{
            let format:MTLPixelFormat
            if field.format=="r32float-le"{format = .r32Float}
            else if field.format=="rgba8-linear"{format = .rgba8Unorm}
            else{throw X40RasterError.source}
            values[field.id]=try texture(field.bytes,field.width,field.height,format,field.mipmaps)
        }
        guard Set(values.keys)==Set(["heightField","bendField","gardens","rough","cityInk","tideMap"]),
              let upload=q.makeCommandBuffer(),let blit=upload.makeBlitCommandEncoder() else{throw X40RasterError.gpu}
        for t in values.values where t.mipmapLevelCount>1{blit.generateMipmaps(for:t)}
        blit.endEncoding();upload.commit();upload.waitUntilCompleted()
        guard upload.status == .completed else{throw X40RasterError.gpu}
        textures=values
        var members=[[MTLRenderPipelineState]]()
        for url in [original,negative] {
            let library=try d.makeLibrary(URL:url)
            guard library.device===d,let vf=library.makeFunction(name:"cityTerrainContextVertex") else{throw X40RasterError.gpu}
            var states=[MTLRenderPipelineState]()
            for outer in [false,true]{
                var value=outer;let constants=MTLFunctionConstantValues()
                constants.setConstantValue(&value,type:.bool,index:0)
                let desc=MTLRenderPipelineDescriptor()
                desc.vertexFunction=vf
                desc.fragmentFunction=try library.makeFunction(name:"cityTerrainContextFragment",constantValues:constants)
                desc.colorAttachments[0].pixelFormat = .rgba16Float
                desc.depthAttachmentPixelFormat = .depth32Float
                states.append(try d.makeRenderPipelineState(descriptor:desc))
            }
            members.append(states)
        }
        pipelines=members
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let state=d.makeDepthStencilState(descriptor:dd) else{throw X40RasterError.gpu}
        depthState=state
    }
    struct Image {let color,depth:Data;let calls,triangles:Int}
    func render(_ f:X40RasterFixture.Frame,bins:[CityTerrainVisualBin],control:Bool)throws->Image{
        let w=f.w,h=f.height,colorRow=w*8,depthRow=w*4
        guard colorRow%256==0,depthRow%256==0 else{throw X40RasterError.layout}
        func target(_ fmt:MTLPixelFormat)->MTLTexture? {
            let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:w,height:h,mipmapped:false);td.storageMode = .private;td.usage = .renderTarget
            return device.makeTexture(descriptor:td)
        }
        guard let color=target(.rgba16Float),let depth=target(.depth32Float),
              let cb=device.makeBuffer(length:colorRow*h,options:.storageModeShared),let db=device.makeBuffer(length:depthRow*h,options:.storageModeShared),
              let command=queue.makeCommandBuffer() else{throw X40RasterError.gpu}
        let pass=MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        guard let e=command.makeRenderCommandEncoder(descriptor:pass) else{throw X40RasterError.gpu}
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:w,height:h))
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        e.setDepthStencilState(depthState);e.setCullMode(.back);e.setFrontFacing(.counterClockwise)
        let clip=f.clipColumns.map{SIMD4<Float>($0)},mat=f.material
        clip.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        mat.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        var height=Float(h);e.setFragmentBytes(&height,length:4,index:1)
        e.setVertexTexture(textures["bendField"],index:0);e.setVertexTexture(textures["gardens"],index:1);e.setVertexTexture(textures["heightField"],index:2)
        e.setFragmentTexture(textures["rough"],index:0);e.setFragmentTexture(textures["cityInk"],index:1);e.setFragmentTexture(textures["tideMap"],index:2)
        var calls=0,triangles=0
        for b in bins where !b.rows.isEmpty{
            let t=resource.templates[b.index%4],origins=b.rows.map{SIMD2(Float(bitPattern:$0.worldXWord),Float(bitPattern:$0.worldZWord))}
            let pipeline=pipelines[control ? 1:0][b.outer ? 1:0]
            e.setRenderPipelineState(pipeline);e.setVertexBuffer(vertices,offset:t.vertexOffsetBytes,index:0)
            origins.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:2)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:t.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:t.indexOffsetBytes,instanceCount:origins.count)
            calls+=1;triangles+=t.indexCount*origins.count/3
        }
        e.endEncoding()
        guard calls==f.expectedCalls,triangles==f.expectedTriangles,let blit=command.makeBlitCommandEncoder() else{throw X40RasterError.selection}
        let size=MTLSize(width:w,height:h,depth:1)
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:size,to:cb,destinationOffset:0,destinationBytesPerRow:colorRow,destinationBytesPerImage:colorRow*h)
        blit.copy(from:depth,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:size,to:db,destinationOffset:0,destinationBytesPerRow:depthRow,destinationBytesPerImage:depthRow*h)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        guard command.status == .completed else{throw X40RasterError.gpu}
        return .init(color:Data(bytes:cb.contents(),count:colorRow*h),depth:Data(bytes:db.contents(),count:depthRow*h),calls:calls,triangles:triangles)
    }
}

/// Actual Apple raster proof. A/B/A compares all pixels, and the original
/// source has 34,599 predeclared stable interior cross-device sample sites.
/// Do not change these tolerances to force a green conclusion.
@main private struct AppleRasterChecks{
    static func main()throws{
        let a=CommandLine.arguments;guard a.count==5 else{throw X40RasterError.layout}
        let root=URL(fileURLWithPath:a[2]),resource=try CityTerrainVisualResource.load(contextRoot:root.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:root.appendingPathComponent("CityPracticeAssets")),
            fixture=try X40RasterFixture.load(URL(fileURLWithPath:a[1]))
        let gpu=try RasterGPU(resource,original:URL(fileURLWithPath:a[3]),negative:URL(fileURLWithPath:a[4]))
        var active=0,inactive=0,coverTotal=0,changeTotal=0,probeCount=0,crossFailures=0,maxDepth:Float=0,maxColor:Float=0,maxDelta:Float=0
        for f in fixture.frames{
            try autoreleasepool{
                let selected=try X40RasterFixture.selection(f,resource:resource)
                let A=try gpu.render(f,bins:selected,control:false),B=try gpu.render(f,bins:selected,control:true),again=try gpu.render(f,bins:selected,control:false)
                guard A.color==again.color,A.depth==again.depth,A.depth==B.depth,A.calls==B.calls,A.triangles==B.triangles else{throw X40RasterError.parity}
                func words(_ d:Data)->[UInt16]{d.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))}}
                let ac=words(A.color),bc=words(B.color),dep=A.depth.withUnsafeBytes{Array($0.bindMemory(to:Float.self))}
                func value(_ x:UInt16)->Float{Float(Float16(bitPattern:x))}
                let N=f.w*f.height
                guard ac.count==N*4,bc.count==N*4,dep.count==N else{throw X40RasterError.layout}
                var cover=0,changes=0,nonmonotonic=0
                for i in 0..<N{
                    let j=4*i
                    guard ac[j+3]==bc[j+3],dep[i].isFinite,dep[i]>=0,dep[i]<=1 else{throw X40RasterError.parity}
                    if ac[j+3]==0{
                        guard dep[i]==1 else{throw X40RasterError.parity};continue
                    }
                    guard ac[j+3]==0x3c00,dep[i]<1 else{throw X40RasterError.parity}
                    cover+=1;var change=false
                    for k in 0..<3{
                        let x=value(ac[j+k]),y=value(bc[j+k])
                        guard x.isFinite,y.isFinite,x>=0,y>=0 else{throw X40RasterError.numeric}
                        if x+0.000001<y{nonmonotonic+=1}
                        if ac[j+k] != bc[j+k]{change=true}
                    }
                    if change{changes+=1}
                }
                guard nonmonotonic==0 else{throw X40RasterError.parity}
                if f.active{guard changes>1000 else{throw X40RasterError.parity};active+=1}
                else{guard changes==0,A.color==B.color else{throw X40RasterError.parity};inactive+=1}
                coverTotal+=cover;changeTotal+=changes
                // Cross-device checks are additional to exact same-device
                // A/B/A. Source/Apple coverage may differ at dissolve edges,
                // but interior opaque sites must ALL remain covered.
                var failures=0,frameMaxColor:Float=0,frameMaxDepth:Float=0,frameMaxDelta:Float=0
                if abs(cover-f.source.covered)>N/200{failures+=1}
                if abs(changes-f.source.changed)>N/100{failures+=1}
                for p in f.source.probes{
                    let i=p.y*f.w+p.x,j=i*4;probeCount+=1
                    if ac[j+3] != 0x3c00 || bc[j+3] != 0x3c00 {failures+=1;continue}
                    let de=abs(dep[i]-p.depth);frameMaxDepth=max(frameMaxDepth,de)
                    if de>0.00002{failures+=1}
                    for k in 0..<3{
                        let x=value(ac[j+k]),y=value(bc[j+k]),ex=p.a[k],ey=p.b[k]
                        let ea=abs(x-ex),eb=abs(y-ey),d=abs((x-y)-(ex-ey))
                        frameMaxColor=max(frameMaxColor,ea,eb);frameMaxDelta=max(frameMaxDelta,d)
                        if ea>0.006+0.025*abs(ex) || eb>0.006+0.025*abs(ey) {failures+=1}
                        if d>0.003+0.05*abs(ex-ey) {failures+=1}
                    }
                }
                crossFailures+=failures;maxColor=max(maxColor,frameMaxColor);maxDepth=max(maxDepth,frameMaxDepth);maxDelta=max(maxDelta,frameMaxDelta)
                print("X40_APPLE_RASTER frame=\(f.frame) covered=\(cover)/\(f.source.covered) changed=\(changes)/\(f.source.changed) depthMax=\(frameMaxDepth) colorMax=\(frameMaxColor) deltaMax=\(frameMaxDelta) crossFailures=\(failures) A/B depth & A/A exact")
            }
        }
        print("X40_APPLE_RASTER_SUMMARY device=\(gpu.device.name) active=\(active) inactive=\(inactive) covered=\(coverTotal) changed=\(changeTotal) probes=\(probeCount) depthMax=\(maxDepth) colorMax=\(maxColor) deltaMax=\(maxDelta) crossFailures=\(crossFailures)")
        guard active==32,inactive==8,probeCount==34599,crossFailures==0 else{throw X40RasterError.parity}
    }
}
