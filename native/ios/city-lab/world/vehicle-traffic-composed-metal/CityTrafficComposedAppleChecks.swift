import Foundation
import Metal

/// Actual Mac GPU only. Original wide camera from the first source frame
/// and a synthetic strictly nearer opaque ink rectangle; never a game frame.
@main enum CityTrafficComposedAppleChecks {
    struct Input:Decodable {
        struct Trace:Decodable {let start:CitySessionStart}
        let traces:[Trace]
    }
    struct Cameras:Decodable {
        struct Witness:Decodable {
            struct Row:Decodable {let kind,id:Int,words:[UInt32]}
            let vp,eye:[Double],reach:Double,rows:[Row]
        }
        let test:Witness
    }
    enum Failure:Error {case source, unavailable, output, wrongTarget, stale}
    @MainActor static func main()throws {
        let a=CommandLine.arguments,d=URL(fileURLWithPath:a[1],isDirectory:true)
        func data(_ f:String)throws->Data{try Data(contentsOf:d.appendingPathComponent(f))}
        guard a.count==7,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw Failure.unavailable}
        let archive=try CityTileArchive(data:data("west.json"),scope:.qualifiedWest),registry=try CityTrafficRegistry(data:data("registry.json"))
        let source=try JSONDecoder().decode(Input.self,from:data("visual.json"))
        let resource=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[2]),cityAssetsRoot:URL(fileURLWithPath:a[3]))
        let witness=try JSONDecoder().decode(Cameras.self,from:Data(contentsOf:URL(fileURLWithPath:a[4]))).test
        let refs=URL(fileURLWithPath:a[5],isDirectory:true)
        let model=try CityTrafficMeshArchive(data:data("mesh/moving-mesh.bin"))
        let s=try CityVehicleSession(archive:archive,start:source.traces[0].start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
           streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
           checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        let own=try CityTrafficFullContextAuthority(session:s,registry:registry,resource:resource),run=try own.begin()
        let vp=witness.vp,clip=stride(from:0,to:16,by:4).map{SIMD4<Double>(vp[$0],vp[$0+1],vp[$0+2],vp[$0+3])}
        let planes:[CityTrafficVisualPlane]=[(0,-1.0),(0,1.0),(1,1.0),(1,-1.0),(2,-1.0),(2,1.0)].map{axis,sign in
            let raw=clip.map{$0.w+sign*$0[axis]},k=1/sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
            return .init(x:raw[0]*k,y:raw[1]*k,z:raw[2]*k,c:raw[3]*k)
        }
        let query=CityTrafficVisualQuery(reach:witness.reach,eco:false,quiet:false,planes:planes),frame=try own.capture(query,run:run)
        guard frame.sedanIDs==witness.rows.filter({$0.kind==0}).map(\.id),frame.truckIDs==witness.rows.filter({$0.kind==1}).map(\.id),
              frame.rows.filter({$0.words != nil}).map(\.words)==witness.rows.map({Optional($0.words)}) else{throw Failure.source}
        var lanes=[[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[Float(witness.eye[0]),Float(witness.eye[1]),Float(witness.eye[2]),0]
        lanes[1]=[0.15,0.22,0.46,0];lanes[2]=[0.71,0.25,0.49,0];lanes[3]=[0.16,0.90,0.86,0]
        lanes[13]=[Float(witness.reach),800,0,0]
        let u=try CityStockTerrainUniforms(lanes),n=1024
        let gpu=try CityTrafficComposedMetal(device:device,library:try device.makeLibrary(URL:URL(fileURLWithPath:a[6])),archive:model)
        let plan=try gpu.prepare(authority:own,run:run,query:query,frame:frame,glClipColumns:clip,material:u,width:n,height:n)
        let sentinel=try device.makeLibrary(source:"""
           #include <metal_stdlib>
           using namespace metal;
           vertex float4 blockVert(uint i [[vertex_id]]) {
               const float2 p[6]={float2(-1,-1),float2(.25,-1),float2(.25,1),float2(-1,-1),float2(.25,1),float2(-1,1)};
               return float4(p[i],0.1,1);
           }
           fragment float4 blockFrag(){return float4(.04,.44,.12,1);}
           """,options:nil)
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=sentinel.makeFunction(name:"blockVert");p.fragmentFunction=sentinel.makeFunction(name:"blockFrag")
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
        let ps=try device.makeRenderPipelineState(descriptor:p),z=MTLDepthStencilDescriptor()
        z.isDepthWriteEnabled=true;z.depthCompareFunction = .lessEqual
        guard let ds=device.makeDepthStencilState(descriptor:z)else{throw Failure.unavailable}
        func target(_ f:MTLPixelFormat)throws->MTLTexture {
            let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:n,height:n,mipmapped:false);t.storageMode = .private;t.usage = .renderTarget
            guard let t=device.makeTexture(descriptor:t)else{throw Failure.unavailable};return t
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .store
        guard let wrong=queue.makeCommandBuffer()else{throw Failure.unavailable}
        pass.colorAttachments[0].texture=try target(.bgra8Unorm)
        do{try gpu.validate(command:wrong,descriptor:pass,plan:plan);throw Failure.wrongTarget}catch CityTrafficComposedError.incompatible{}
        pass.colorAttachments[0].texture=color
        func draw(_ order:Int)throws->Data {
            let pitch=n*4
            guard let cmd=queue.makeCommandBuffer(),let read=device.makeBuffer(length:n*pitch,options:.storageModeShared)else{throw Failure.unavailable}
            try gpu.validate(command:cmd,descriptor:pass,plan:plan)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.unavailable}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(n),height:Double(n),znear:0,zfar:1))
            func ink(){e.setRenderPipelineState(ps);e.setDepthStencilState(ds);e.setCullMode(.none);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:6)}
            if order==1{ink()}
            let r=try gpu.encode(e,descriptor:pass,plan:plan)
            guard r.sedanIDs==frame.sedanIDs,r.truckIDs==frame.truckIDs,r.drawCalls==2,r.instanceConstantBytes==35*64 else{throw Failure.source}
            if order==2{ink()}
            e.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure.unavailable}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:n,height:n,depth:1),
                      to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:n*pitch)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure.output}
            return Data(bytes:read.contents(),count:n*pitch)
        }
        let alone=try draw(0),blockFirst=try draw(1),trafficFirst=try draw(2)
        guard blockFirst==trafficFirst else{throw Failure.output}
        var bad=0,coverage=0,maximum=0
        for (name,result) in [("traffic-only",alone),("block-first",blockFirst)] {
            let original=try Data(contentsOf:refs.appendingPathComponent(name+".rgba"))
            guard original.count==result.count else{throw Failure.source}
            for y in 0..<n{for x in 0..<n{
                let a=4*(y*n+x),b=4*((n-y-1)*n+x)
                // Physical readback BGRA/top-left versus original RGBA/bottom-left.
                if original[a+3] != result[b+3]{coverage+=1;continue}
                let delta=max(abs(Int(original[a])-Int(result[b+2])),abs(Int(original[a+1])-Int(result[b+1])),abs(Int(original[a+2])-Int(result[b])))
                if delta>1{bad+=1};maximum=max(maximum,delta)
            }}
        }
        print("X30_ACTUAL_METAL_TRAFFIC sharedDepthOrder=exact coverageDiff=\(coverage) deltaGT1=\(bad) maximum=\(maximum) gpu=\(device.name)")
        guard coverage==0 && bad<=16 else{throw Failure.output}
        own.invalidate()
        guard let stale=queue.makeCommandBuffer()else{throw Failure.unavailable}
        do{try gpu.validate(command:stale,descriptor:pass,plan:plan);throw Failure.stale}catch CityTrafficComposedError.stale{}
        own.retire();_=try s.retire(lease:s.lease)
    }
}
