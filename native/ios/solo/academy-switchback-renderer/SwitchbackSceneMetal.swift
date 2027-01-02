#if canImport(Metal) && canImport(CryptoKit) && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
import Foundation
import Metal
import CryptoKit
import simd

/// Existing Stage encoder-only capability. No view, display link, drawable,
/// command queue, command submission, camera ownership or physics pointer.
/// The application must keep its regular frame admission/retirement and
/// send the exact scoped NativeAcademyRenderDomain packet once per draw.
@MainActor final class SwitchbackSceneMetal {
    enum Failure:Error,Equatable {case incompatibleResource,missingMesh(String),pipeline(String),invalidFrame,upload,scope}
    struct CameraView {
        let camera:NativeRendererMath.Camera
        let width,height:Int
        // These are actual existing camera owner's source lens parameters.
        let horizon,sun,scale,screenCenterX:Double
        let tick:Int
    }
    struct VehicleModels {let chassis,sprung:simd_float4x4;let position:SIMD3<Float>}
    struct DrawReceipt {let tick,roadIndices,environmentDraws,opaqueDraws,transparentDraws,pointDraws,instances:Int;let activePools:Set<String>}
    private struct Vertex {var position,normal,color,uv,aux:SIMD4<Float>}
    private struct Instance {var transform:simd_float4x4;var fade:SIMD4<Float>}
    private struct U {
        var clip:simd_float4x4
        var eye,screen,view,atmos,route,quality,horizonColor,sunWorld,ridges,lampOrigin,lampSpread,tail,right,up,forward:SIMD4<Float>
    }
    private struct Wire:Decodable {
        struct Row:Decodable {let id,path,residency,sha256:String;let bytes:Int}
        struct Horizon:Decodable{let id,name,sha256:String;let bytes:Int}
        let schema,sourceTree,catalogSHA256,noiseSHA256:String
        let horizon:[Horizon],active:[Row],additionalBytes:Int,productActivation:Bool
    }
    private struct Mesh {let id:String,kind:UInt32,v:MTLBuffer,i:MTLBuffer?,count,capacity,vertexCount:Int;let renderOrder:Int}
    private struct Env {let id:String,kind:UInt32,v,i:MTLBuffer;let count:Int}
    private let device:MTLDevice,upload:MTLCommandBuffer
    private let props:[Mesh],environment:[Env],roadIndices:MTLBuffer,roadStations:MTLBuffer,rough:MTLTexture
    private let sky,road,opaque,fauna,wraith,points:MTLRenderPipelineState
    private let depthWrite,depthRead:MTLDepthStencilState
    static let resourceManifestSHA="5085173a2023438ddc1b7782c7fa9666a5662618578cd93587352262f8eda27e"
    private static let kinds:[String:UInt32]=["coast.palm":0,"coast.lamp":0,"coast.marker":0,"coast.manta":1,"coast.chevron":2,"district.palm":0,"district.portal":0,"district.cliff":3,"district.falls":4,"district.wave":5,"district.tower":6,"district.billboard":7,"district.bubble":8,"abbey.nave":9,"abbey.tower":9,"abbey.arch":9,"fauna.whale":10,"fauna.shoal":11,"wraith.near":12,"wraith.far":12,"coast.motes":13,"wraith.dust":14]
    init(device:MTLDevice,library:MTLLibrary,sampleCount:Int,color:MTLPixelFormat,depth:MTLPixelFormat,
         showroomRoot:URL,extraRoot:URL,uploadCommand:MTLCommandBuffer)throws {
        guard library.device===device,uploadCommand.device===device,uploadCommand.status == .notEnqueued,
              color == .bgra8Unorm_srgb,depth == .depth32Float,[1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),
              MemoryLayout<Vertex>.stride==80,MemoryLayout<Instance>.stride==80,MemoryLayout<U>.stride==304 else{throw Failure.incompatibleResource}
        self.device=device;upload=uploadCommand
        func read(_ root:URL,_ name:String,_ max:Int,_ pin:String)throws->Data {
            let data=try SoloHighwaySceneryFiles.read(url:root.appendingPathComponent(name),limit:max)
            guard SoloHighwaySceneryFiles.sha256(data)==pin else{throw Failure.missingMesh(name)};return data
        }
        func bytes(_ data:Data,_ label:String)throws->MTLBuffer {
            guard let b=data.withUnsafeBytes({p -> MTLBuffer? in guard let a=p.baseAddress,p.count>0 else{return nil};return device.makeBuffer(bytes:a,length:p.count,options:.storageModeShared)})else{throw Failure.upload};b.label=label;return b
        }
        func buffer<T>(_ items:[T],_ label:String)throws->MTLBuffer {
            guard let b=items.withUnsafeBufferPointer({p -> MTLBuffer? in guard let a=p.baseAddress,p.count>0 else{return nil};return device.makeBuffer(bytes:a,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)})else{throw Failure.upload};b.label=label;return b
        }
        let manifest=try read(extraRoot,"switchback-resources.json",65536,Self.resourceManifestSHA),wire=try JSONDecoder().decode(Wire.self,from:manifest)
        guard wire.schema=="switchback-mobile-scene-v1",wire.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",!wire.productActivation,
              wire.active.count==22,Set(wire.active.map(\.id))==Set(Self.kinds.keys),wire.additionalBytes==599468,
              wire.horizon.map(\.id)==["horizon.ridge0","horizon.ridge1","horizon.sky","horizon.sun","horizon.sea"]else{throw Failure.incompatibleResource}
        let rawCatalog=try read(showroomRoot,"scenery.json",256*1024,wire.catalogSHA256)
        let cat=try SoloHighwaySceneryCatalog.checked(rawCatalog,sha256:SoloHighwaySceneryFiles.sha256)
        var staticMeshes=[String:(MTLBuffer,MTLBuffer?)](),all=[Mesh](),additional=Set<String>(),additionalBytes=0
        for row in wire.active {
            let d=try cat.descriptor(id:row.id),kind=Self.kinds[row.id]!
            guard row.bytes==d.bytes,row.sha256==d.sha256,row.path=="meshes/"+d.sha256+".bin" else{throw Failure.missingMesh(row.id)}
            let root:URL
            if row.residency=="existing-original-showroom"{root=showroomRoot}
            else if row.residency=="additional-original-source-mesh"{root=extraRoot;if additional.insert(row.sha256).inserted{additionalBytes+=row.bytes}}
            else{throw Failure.missingMesh(row.id)}
            let data=try read(root,row.path,d.bytes,d.sha256);_=try cat.validate(bytes:data,id:row.id,sha256:SoloHighwaySceneryFiles.sha256)
            let isPoint=d.kind=="points";guard isPoint==(kind==13||kind==14)else{throw Failure.missingMesh(row.id)}
            let streams=Dictionary(uniqueKeysWithValues:d.attributeStreams.map{($0.name,$0)})
            guard let position=streams["position"],position.components==3 else{throw Failure.missingMesh(row.id)}
            if kind==9{guard streams["panel"]?.components==3 else{throw Failure.missingMesh(row.id)}}
            if kind==10||kind==11{guard streams["pigment"]?.components==3 else{throw Failure.missingMesh(row.id)}}
            if kind==12{guard streams["strand"]?.components==2 else{throw Failure.missingMesh(row.id)}}
            func word(_ s:SoloHighwayStaticStream?,_ j:Int,_ c:Int,_ fallback:Float=0)throws->Float {
                guard let s,c<s.components,j<s.count else{return fallback};let p=s.offset+(j*s.components+c)*s.wordBytes
                switch s.storage {case "f32":return Float(bitPattern:UInt32(littleEndian:data.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:p,as:UInt32.self)}))
                case "u16" where s.normalized:return Float(UInt16(littleEndian:data.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:p,as:UInt16.self)}))/65535
                default:throw Failure.missingMesh(row.id)}
            }
            var vertices=[Vertex]();vertices.reserveCapacity(d.vertexCount)
            let c=streams["color"],n=streams["normal"],uv=streams["uv"],aux=streams["panel"] ?? streams["pigment"] ?? streams["strand"],rgb=d.material.color ?? [1,1,1]
            for j in 0..<d.vertexCount {
                vertices.append(.init(position:SIMD4(try word(position,j,0),try word(position,j,1),try word(position,j,2),1),normal:SIMD4(try word(n,j,0),try word(n,j,1,1),try word(n,j,2),0),color:SIMD4(try word(c,j,0,Float(rgb[0])),try word(c,j,1,Float(rgb[1])),try word(c,j,2,Float(rgb[2])),try word(c,j,3,1)),uv:SIMD4(try word(uv,j,0),try word(uv,j,1),0,0),aux:SIMD4(try word(aux,j,0),try word(aux,j,1),try word(aux,j,2),0)))
            }
            var indices:[UInt32]=[]
            if !isPoint {if let ix=d.index{for j in 0..<ix.count {let p=ix.offset+j*ix.wordBytes;indices.append(ix.storage=="u16" ? UInt32(UInt16(littleEndian:data.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:p,as:UInt16.self)})):UInt32(littleEndian:data.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:p,as:UInt32.self)}))}}else{indices=(0..<d.vertexCount).map(UInt32.init)}}
            let packed:(MTLBuffer,MTLBuffer?)
            if let b=staticMeshes[d.sha256]{packed=b}else{packed=(try buffer(vertices,row.id),isPoint ? nil:try buffer(indices,row.id+" source indices"));staticMeshes[d.sha256]=packed}
            all.append(.init(id:row.id,kind:kind,v:packed.0,i:packed.1,count:indices.count,capacity:d.instanceCapacity,vertexCount:d.vertexCount,renderOrder:d.renderOrder))
        }
        guard additional.count==14,additionalBytes==wire.additionalBytes else{throw Failure.incompatibleResource};props=all
        let spec=[(842,2520),(842,2520),(925,4968),(3577,20304),(13231,78000)];var env=[Env]()
        for (i,h) in wire.horizon.enumerated(){let (vc,ic)=spec[i],b=try read(showroomRoot,h.name,h.bytes,h.sha256);guard b.count==vc*12+ic*2,h.name==h.id.replacingOccurrences(of:"horizon.",with:"")+".bin" else{throw Failure.missingMesh(h.id)};let v=Data(b.prefix(vc*12)),ix=Data(b.suffix(ic*2));guard v.withUnsafeBytes({p in stride(from:0,to:p.count,by:4).allSatisfy{Float(bitPattern:UInt32(littleEndian:p.loadUnaligned(fromByteOffset:$0,as:UInt32.self))).isFinite}}),ix.withUnsafeBytes({p in stride(from:0,to:p.count,by:2).allSatisfy{Int(UInt16(littleEndian:p.loadUnaligned(fromByteOffset:$0,as:UInt16.self)))<vc}})else{throw Failure.missingMesh(h.id)};env.append(.init(id:h.id,kind:UInt32(i),v:try bytes(v,h.id),i:try bytes(ix,h.id+" source indices"),count:ic))};environment=env
        roadIndices=try buffer(SoloHighwayRibbon.indices,"Switchback original road indices");roadStations=try buffer(SoloHighwayRibbon.stations,"Switchback original independent station attribute")
        let data=try read(showroomRoot,"noise.rgba",1048576,wire.noiseSHA256);guard data.count==1048576 else{throw Failure.incompatibleResource}
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);td.storageMode = .shared;td.usage = [.shaderRead]
        guard let t=device.makeTexture(descriptor:td),let blit=uploadCommand.makeBlitCommandEncoder()else{throw Failure.upload}
        data.withUnsafeBytes{p in if let first=p.baseAddress{t.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:first,bytesPerRow:2048)}};blit.generateMipmaps(for:t);blit.endEncoding();t.label="Original source asphalt/grain";rough=t
        func pipeline(_ v:String,_ f:String,_ blend:Int=0)throws->MTLRenderPipelineState {
            guard let vs=library.makeFunction(name:v),let fs=library.makeFunction(name:f)else{throw Failure.pipeline(v)}
            let d=MTLRenderPipelineDescriptor();d.label=v;d.vertexFunction=vs;d.fragmentFunction=fs;d.colorAttachments[0].pixelFormat=color;d.depthAttachmentPixelFormat=depth;d.rasterSampleCount=sampleCount
            if blend != 0 {let a=d.colorAttachments[0]!;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add;a.sourceRGBBlendFactor=blend==3 ? .one:.sourceAlpha;a.destinationRGBBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha}
            return try device.makeRenderPipelineState(descriptor:d)
        }
        sky=try pipeline("switchbackHorizonV","switchbackHorizonF");road=try pipeline("switchbackRoadV","switchbackRoadF");opaque=try pipeline("switchbackPropV","switchbackPropF");fauna=try pipeline("switchbackPropV","switchbackPropF",1);wraith=try pipeline("switchbackWraithV","switchbackWraithF",3);points=try pipeline("switchbackPointV","switchbackPointF",2)
        func depthState(_ write:Bool)throws->MTLDepthStencilState{let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=write;guard let s=device.makeDepthStencilState(descriptor:d)else{throw Failure.upload};return s}
        depthWrite=try depthState(true);depthRead=try depthState(false)
    }
    static func models(_ pose:NativeAcademyRenderDomain.Vehicle)->VehicleModels {
        let p=SIMD3(Float(pose.location.x),Float(pose.location.y),Float(pose.location.z)),yaw=Float(pose.yaw)
        let chassis=NativeRendererMath.model(position:p,axes:NativeRendererMath.vehicleAxes(yaw:yaw,road:.init(heading:0,grade:0,bank:0)))
        // Exact existing source .347 sprung shell/optical pivot, identical to
        // GroundedSceneProjection.sprung; only the Stage's current car pose is used.
        let pitch=Float(pose.pitch),roll=Float(pose.roll),travel=Float(pose.travel),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
        let r=SIMD3(cr,cp*sr,sp*sr),u=SIMD3(-sr,cp*cr,sp*cr),b=SIMD3<Float>(0,-sp,cp),t=SIMD3<Float>(0,0.347+travel,0)-u*0.347
        let local=simd_float4x4(columns:(NativeRendererMath.vector4(r),NativeRendererMath.vector4(u),NativeRendererMath.vector4(b),NativeRendererMath.vector4(t,1)))
        return .init(chassis:chassis,sprung:chassis*local,position:p)
    }
    /// Call in the SAME uncommitted Stage encoder. The actual Stage draws its
    /// own real stock vehicles in the closures; no vehicle authority/receipt
    /// is inferred from this scene encoder. Source points/transparent layers
    /// follow opaque environment/stock body before the caller's final optics.
    func encode(owner:NativeAcademyRenderDomain,packet p:NativeAcademyRenderDomain.Packet,camera c:CameraView,
                command:MTLCommandBuffer,encoder e:MTLRenderCommandEncoder,
                vehiclesOpaque:(MTLRenderCommandEncoder,NativeAcademyRenderDomain.Packet,CameraView)throws->Void,
                vehiclesOptical:(MTLRenderCommandEncoder,NativeAcademyRenderDomain.Packet,CameraView)throws->Void)throws->DrawReceipt {
        try owner.validateForEncoding(p)
        guard command.device===device,command.commandQueue===upload.commandQueue,command.status == .notEnqueued,command.retainedReferences,e.device===device,
              (command===upload || upload.status == .completed || upload.status == .committed || upload.status == .scheduled),
              c.tick==p.tick,(1...16384).contains(c.width),(1...16384).contains(c.height),abs(Double(c.width)/Double(c.height)-p.presentation.aspect)<1e-8,
              [c.horizon,c.sun,c.scale,c.screenCenterX].allSatisfy(\.isFinite),c.scale>0,c.scale<=16,p.road.count==16870,p.road.allSatisfy(\.isFinite) else{throw Failure.invalidFrame}
        let cam=c.camera
        func vector(_ d:SIMD3<Float>,_ a:Float=0)->SIMD4<Float>{SIMD4(d.x,d.y,d.z,a)}
        let sea=Float(p.atmosphere.sea),magic=Float(p.atmosphere.magic)
        let baseHorizon=SIMD3<Float>(0.968-0.834*sea,0.429-0.218*sea,0.63-0.136*sea),h=baseHorizon+(SIMD3<Float>(0.025,0.205,0.322)-baseHorizon)*magic
        let k=676*cam.halfTan.y,scale=Float(c.scale),aspect=Float(p.presentation.aspect),moon=magic>0.5
        let sunPos=cam.eye+cam.axes.forward*338+cam.axes.right*(Float(c.sun-c.screenCenterX)*k*aspect)+cam.axes.up*(k*scale*(moon ? 0.086:0.046+0.24*sea))
        let sunRadius=k*scale*(moon ? 0.047:0.099)*(moon ? 1:1-0.46*sea)
        let player=Self.models(p.player),m=player.sprung,lamp=m.columns.3+m.columns.1*0.685+m.columns.2*2.229
        var u=U(clip:cam.viewProjection,eye:vector(cam.eye),screen:SIMD4(Float(c.width),Float(c.height),Float(c.horizon),Float(c.sun)),view:SIMD4(aspect,scale,Float(p.presentation.clock),Float(p.presentation.dream)),atmos:SIMD4(sea,magic,Float(p.dusk),Float(p.nitro)),route:SIMD4(Float(p.distanceM),Float(p.run),Float(p.lapPosition),p.presentation.reverse ? -1:1),quality:SIMD4(Float(p.presentation.detail),Float(p.roadRange),Float(p.abbeyRange),Float(p.presentation.flow)),horizonColor:vector(h),sunWorld:vector(sunPos,sunRadius),ridges:SIMD4(sunPos.x*0.81+Float(sin(p.player.station*0.00091))*32,sunPos.x*0.81+Float(sin(p.player.station*0.00091+1))*32,Float(p.dustStation),p.presentation.eco ? 139:186),lampOrigin:SIMD4(lamp.x,lamp.z,m.columns.0.x,m.columns.0.z),lampSpread:SIMD4(0.64,10.6,0,0),tail:SIMD4(Float(p.player.lateral),Float(p.player.yaw),Float(p.player.brake),0),right:vector(cam.axes.right),up:vector(cam.axes.up),forward:vector(cam.axes.forward))
        let floats=[u.clip.columns.0,u.clip.columns.1,u.clip.columns.2,u.clip.columns.3,u.eye,u.screen,u.view,u.atmos,u.route,u.quality,u.horizonColor,u.sunWorld,u.ridges,u.lampOrigin,u.lampSpread,u.tail,u.right,u.up,u.forward]
        guard floats.allSatisfy({v in v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite})else{throw Failure.invalidFrame}
        // Immutable per-command buffers, not reusable CPU arrays under the
        // existing Stage's 1–3 pending GPU command slots. Normal Metal command
        // buffers retain referenced resources until command completion.
        func dynamic<T>(_ a:[T],_ name:String)throws->MTLBuffer {guard let b=a.withUnsafeBufferPointer({p -> MTLBuffer? in guard let q=p.baseAddress,p.count>0 else{return nil};return device.makeBuffer(bytes:q,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)})else{throw Failure.upload};b.label=name;return b}
        let rb=try dynamic(p.road,"Immutable actual Switchback road frame")
        var instanceBuffers=[String:(MTLBuffer,Int)](),instanceCount=0
        for mesh in props where mesh.i != nil {let rows=p.batches[mesh.id] ?? [];guard rows.count<=mesh.capacity else{throw Failure.invalidFrame};if rows.isEmpty{continue}
            let items=try rows.map{row -> Instance in let m=row.matrix;guard (0..<16).allSatisfy({m[$0].isFinite}),row.opacity.isFinite,(0...1).contains(row.opacity)else{throw Failure.invalidFrame};return .init(transform:simd_float4x4(columns:(SIMD4(m[0],m[1],m[2],m[3]),SIMD4(m[4],m[5],m[6],m[7]),SIMD4(m[8],m[9],m[10],m[11]),SIMD4(m[12],m[13],m[14],m[15]))),fade:SIMD4(row.opacity,0,0,0))}
            instanceBuffers[mesh.id]=(try dynamic(items,mesh.id+" actual source frame"),items.count);instanceCount+=items.count
        }
        guard (0...330).contains(p.motes),(0...178).contains(p.wraithDust)else{throw Failure.invalidFrame}
        func common(){e.setFrontFacing(.counterClockwise);e.setCullMode(.none);e.setViewport(MTLViewport(originX:0,originY:0,width:Double(c.width),height:Double(c.height),znear:0,zfar:1));e.setScissorRect(MTLScissorRect(x:0,y:0,width:c.width,height:c.height));e.setVertexBytes(&u,length:MemoryLayout<U>.stride,index:1);e.setFragmentBytes(&u,length:MemoryLayout<U>.stride,index:1);e.setFragmentTexture(rough,index:0)}
        common();e.setRenderPipelineState(sky)
        var skyCalls=0,opCalls=0,trCalls=0,pointCalls=0,active=Set<String>()
        for i in [2,3,0,1,4] {
            if i == 3 && !moon && sea >= 0.998{continue};let h=environment[i];var kind=h.kind
            e.setDepthStencilState(i==2 ? depthRead:depthWrite)
            e.setVertexBuffer(h.v,offset:0,index:0);e.setVertexBytes(&kind,length:4,index:2);e.setFragmentBytes(&kind,length:4,index:2)
            // Source sea has a row-window cull optimization. The full exact
            // index stream is conservatively drawn in this private witness;
            // the Stage integration can re-use actual source window culling.
            e.drawIndexedPrimitives(type:.triangle,indexCount:h.count,indexType:.uint16,indexBuffer:h.i,indexBufferOffset:0);skyCalls+=1
        }
        e.setRenderPipelineState(road);e.setDepthStencilState(depthWrite);e.setVertexBuffer(rb,offset:0,index:0);e.setVertexBuffer(roadStations,offset:0,index:2)
        e.drawIndexedPrimitives(type:.triangle,indexCount:SoloHighwayRibbon.indices.count,indexType:.uint16,indexBuffer:roadIndices,indexBufferOffset:0)
        func instances(_ mesh:Mesh,_ pipeline:MTLRenderPipelineState,_ depth:MTLDepthStencilState){guard let ix=mesh.i,let (b,count)=instanceBuffers[mesh.id],count>0 else{return};var kind=mesh.kind;e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth);e.setVertexBuffer(mesh.v,offset:0,index:0);e.setVertexBuffer(b,offset:0,index:2);e.setVertexBytes(&kind,length:4,index:3);e.setFragmentBytes(&kind,length:4,index:3);e.drawIndexedPrimitives(type:.triangle,indexCount:mesh.count,indexType:.uint32,indexBuffer:ix,indexBufferOffset:0,instanceCount:count);active.insert(mesh.id);if kind<10{opCalls+=1}else{trCalls+=1}}
        for mesh in props where mesh.kind<10{instances(mesh,opaque,depthWrite)}
        try vehiclesOpaque(e,p,c)
        common()
        for mesh in props.filter({(10...12).contains($0.kind)}).sorted(by:{$0.renderOrder<$1.renderOrder}){instances(mesh,mesh.kind==12 ? wraith:fauna,mesh.kind==12 ? depthRead:depthWrite)}
        for mesh in props.filter({$0.kind==13||$0.kind==14}).sorted(by:{$0.renderOrder<$1.renderOrder}){let n=mesh.kind==13 ? p.motes:p.wraithDust;if n==0{continue};guard n<=mesh.vertexCount else{throw Failure.invalidFrame};var kind=mesh.kind;e.setDepthStencilState(depthRead);e.setRenderPipelineState(points);e.setVertexBuffer(mesh.v,offset:0,index:0);e.setVertexBytes(&kind,length:4,index:3);e.setFragmentBytes(&kind,length:4,index:3);e.drawPrimitives(type:.point,vertexStart:0,vertexCount:n);pointCalls+=1;active.insert(mesh.id)}
        try vehiclesOptical(e,p,c)
        try owner.validateForEncoding(p)
        return .init(tick:p.tick,roadIndices:SoloHighwayRibbon.indices.count,environmentDraws:skyCalls,opaqueDraws:opCalls,transparentDraws:trCalls,pointDraws:pointCalls,instances:instanceCount,activePools:active)
    }
}
#endif
