#if canImport(Metal) && HIGHWAY_NATIVE_SALTGLASS_ROUTE
import Foundation
import CryptoKit
import Metal
import simd

/// Separate typed layout2 renderer for exact original route-specific resources.
/// No renderer or route alias, and no score/control authority.
struct Layout2SceneLayers:OptionSet{let rawValue:Int;static let body=Self(rawValue:1),road=Self(rawValue:2),ridge=Self(rawValue:4),sky=Self(rawValue:8),halo=Self(rawValue:16),far=Self(rawValue:32);static let all:Self=[.body,.road,.ridge,.sky,.halo,.far]}
@MainActor final class Layout2RuntimeSceneRenderer<Spec:NativeLayout2RenderSpec> {
    typealias Route=NativeUnbankedCorridorRoute<Spec>;typealias Packet=Layout2RuntimePacket<Spec>
    enum Failure:Error {case invalid(String)}
    struct Manifest:Decodable {
        struct Route:Decodable{let id:String;let index,layout,direction:Int;let length,halfWidth,sectionsMetres:Double;let lapTranslation:[Double]}
        struct Binary:Decodable{let filename,magic,byteOrder,sha256:String;let headerBytes,byteLength:Int}
        struct Bounds:Decodable{let min,max:[Float]}
        struct Section:Decodable {
            struct Body:Decodable{let vertices,indices,windows:CanyonPackedSpan;let bounds:Bounds}
            struct Halo:Decodable{let points,windows:CanyonPackedSpan;let bounds:Bounds?}
            let index,first,end:Int;let center:[Double];let body:Body;let halos:Halo
        }
        struct Skyline:Decodable{struct Layer:Decodable{let layer:Int;let vertices:CanyonPackedSpan;let sourceClipDepthGL:Double};let columns,rowsPerColumn,indexCount:Int;let indices:CanyonPackedSpan;let layers:[Layer]}
        struct Far:Decodable{let vertices,indices:CanyonPackedSpan;let vertexLayout:String;let sourceAnchorKind:String}
        let schemaVersion:Int;let sourceRevision,sourceTree,threeRevision:String;let route:Route;let binary:Binary;let sections:[Section];let skyline:Skyline;let far:Far
    }
    struct Section{let center:SIMD3<Double>;let vertices,indices,points:CanyonPackedSpan;let body:CanyonBodyWindow;let halo:[CanyonBounds]}
    struct SceneUniforms{var vp:simd_float4x4;var centerDepth,eyeRange,tintAngle,lowClock,highHeight:SIMD4<Float>}
    struct FarUniforms{var vp:simd_float4x4;var eyeReach,lap,mistHeight:SIMD4<Float>}
    struct RoadUniforms{var clipFromRoad:simd_float4x4;var eyeRange,horizonDistance,stationTail,lampOrigin,lampSpreadBrake,viewport:SIMD4<Float>}
    struct Counts:Equatable,Codable {var bodyDraws=0,bodyTriangles=0,ridgeTriangles=0,skyTriangles=0,roadTriangles=0,haloPoints=0,farTriangles=0}
    // These omissions are test-only controls (actual GPU effect), never a
    // product quality setting or a source material substitute.
    typealias Layers=Layout2SceneLayers
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static var manifestPin:String{Spec.manifestPin};static var binaryPin:String{Spec.binaryPin};static var appearancePin:String{Spec.appearancePin}
    let device:MTLDevice,route:Route
    private let m:Manifest,sections:[Section],payload,skyVertices,skyIndices,roadIndices:MTLBuffer,rough:MTLTexture
    private let bodyPipeline,ridgePipeline,skyPipeline,roadPipeline,haloPipeline,farPipeline:MTLRenderPipelineState
    private let opaqueDepth,skyDepth,haloDepth:MTLDepthStencilState
    private let lap:SIMD3<Double>
    init(device:MTLDevice,queue:MTLCommandQueue,oldLibrary:MTLLibrary,sharedLibrary:MTLLibrary,sceneLibrary:MTLLibrary,route:Route,
         manifest:Data,binary:Data,appearance:Data,roughBytes:Data,skyXYZ:Data,skyU16:Data,sampleCount:Int)throws {
        let check=Self.sha
        guard Spec.renderPinned,[1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),check(manifest)==Self.manifestPin,check(binary)==Self.binaryPin,check(appearance)==Self.appearancePin,binary.count==Spec.sceneBytes,
              check(roughBytes)=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",roughBytes.count==512*512*4,
              check(skyXYZ)=="cd5e66a92d79f998feace9cf6343d16242f19d7dc51c44d9d55f7aa5227de01e",skyXYZ.count==627*12,
              check(skyU16)=="f6499b43b05f93f3008054f5430a01bf657794f25a23d01bdcf08e5a6fa1cf50",skyU16.count==3264*2,
              MemoryLayout<SceneUniforms>.stride==144,MemoryLayout<RoadUniforms>.stride==160,MemoryLayout<CanyonSceneryUniforms>.stride==128,MemoryLayout<FarUniforms>.stride==112 else{throw Failure.invalid("exact layout2 resources or Metal layout")}
        let parsed=try JSONDecoder().decode(Manifest.self,from:manifest),endpoint=try route.point(at:2400,lateral:0),r=parsed.route
        guard route.id==Spec.id,route.index==Spec.index,route.layout==2,route.direction==1,r.id==route.id,r.index==route.index,r.layout==route.layout,r.direction==route.direction,
              r.length==2400,r.halfWidth==Spec.halfWidth,r.sectionsMetres==120,r.lapTranslation.count==3,zip(r.lapTranslation,[endpoint.x,endpoint.y,endpoint.z]).allSatisfy({abs($0.0-$0.1)<1e-9}),parsed.schemaVersion==Spec.sceneSchema,
              parsed.sourceRevision==Spec.sourceRevision,parsed.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",parsed.threeRevision=="187",
              parsed.binary.magic==Spec.sceneMagic,parsed.binary.filename==Spec.sceneStem+"FullScenery.bin",parsed.binary.byteOrder=="little-endian",parsed.binary.headerBytes==16,parsed.binary.byteLength==binary.count,parsed.binary.sha256==Self.binaryPin,
              parsed.sections.map(\.index)==Array(0..<20),parsed.skyline.layers.map(\.layer)==[0,1,2],parsed.skyline.columns==288,parsed.skyline.rowsPerColumn==5,parsed.skyline.indexCount==6912 else{throw Failure.invalid("route/resource identity")}
        let bytes=[UInt8](binary)
        func word(_ i:Int)->UInt32{UInt32(bytes[i])|UInt32(bytes[i+1])<<8|UInt32(bytes[i+2])<<16|UInt32(bytes[i+3])<<24}
        guard String(bytes:bytes[0..<8],encoding:.ascii)==Spec.sceneMagic,Int(word(8))==Spec.sceneSchema,Int(word(12))==binary.count else{throw Failure.invalid("header")}
        var cursor=16,descriptorCount=0
        func span(_ d:CanyonPackedSpan,_ stride:Int,_ maximum:Int,emptyAllowed:Bool=false)throws{
            let e:Int
            if emptyAllowed && d.count==0 {guard d.offset>=16,d.offset%4==0,d.offset<=binary.count,d.stride==stride,d.byteLength==0,d.sha256==Self.sha(Data())else{throw Failure.invalid("empty halo descriptor")};e=d.offset}
            else{e=try d.validatedEnd(stride:stride,maximumCount:maximum,limit:binary.count)}
            guard d.offset>=cursor,d.offset-cursor<4,bytes[cursor..<d.offset].allSatisfy({$0==0}),check(binary[d.offset..<e])==d.sha256 else{throw Failure.invalid("descriptor")};cursor=e;descriptorCount+=1
        }
        func windows(_ d:CanyonPackedSpan)throws->[CanyonBounds]{var v:[CanyonBounds]=[];for i in 0..<d.count{let o=d.offset+i*24;let b=CanyonBounds(min:SIMD3(Float(bitPattern:word(o)),Float(bitPattern:word(o+4)),Float(bitPattern:word(o+8))),max:SIMD3(Float(bitPattern:word(o+12)),Float(bitPattern:word(o+16)),Float(bitPattern:word(o+20))));guard b.valid else{throw Failure.invalid("window")};v.append(b)};return v}
        var s:[Section]=[]
        for a in parsed.sections {
            let b=a.body,h=a.halos;try span(b.vertices,24,65536);try span(b.indices,2,100000);try span(b.windows,24,600);try span(h.points,28,4096,emptyAllowed:true);try span(h.windows,24,512,emptyAllowed:true)
            let mid=try route.point(at:Double(a.first+60),lateral:0)
            guard a.first==a.index*120,a.end==a.first+120,a.center.count==3,zip(a.center,[mid.x,mid.y,mid.z]).allSatisfy({abs($0.0-$0.1)<1e-9}),h.windows.count==(h.points.count+7)/8,(h.points.count==0 ? h.bounds==nil : h.bounds != nil) else{throw Failure.invalid("section identity")}
            for i in 0..<b.indices.count {let o=b.indices.offset+i*2;guard Int(UInt16(bytes[o])|UInt16(bytes[o+1])<<8)<b.vertices.count else{throw Failure.invalid("index")}}
            s.append(.init(center:SIMD3(mid.x,mid.y,mid.z),vertices:b.vertices,indices:b.indices,points:h.points,body:try CanyonBodyWindow(bounds:windows(b.windows),indexCount:b.indices.count),halo:try windows(h.windows)))
        }
        try span(parsed.skyline.indices,2,6912)
        for l in parsed.skyline.layers {try span(l.vertices,24,1445);guard l.vertices.count==1445,l.sourceClipDepthGL==0.999994-Double(l.layer)*0.000002 else{throw Failure.invalid("ridge depth")}}
        try span(parsed.far.vertices,40,65536);try span(parsed.far.indices,2,100000)
        guard parsed.far.vertices.count==Spec.farVertices,parsed.far.indices.count==Spec.farIndices,parsed.far.indices.count%3==0,parsed.far.vertexLayout=="10 float32: x,y,z,linearR,linearG,linearB,anchorX,anchorY,anchorZ,wet",parsed.far.sourceAnchorKind=="per primitive, same anchor on all three corners" else{throw Failure.invalid("far identity")}
        var anchorSet=Set<[UInt32]>()
        for i in 0..<parsed.far.vertices.count {let o=parsed.far.vertices.offset+i*40;let v=(0..<10).map{word(o+4*$0)};guard v.map({Float(bitPattern:$0)}).allSatisfy({$0.isFinite}),Float(bitPattern:v[9])==0 else{throw Failure.invalid("far dry source vertex")};anchorSet.insert(Array(v[6...9]))}
        for i in stride(from:0,to:parsed.far.indices.count,by:3){var a:[[UInt32]]=[];for k in i..<i+3{let o=parsed.far.indices.offset+k*2,idx=Int(UInt16(bytes[o])|UInt16(bytes[o+1])<<8);guard idx<parsed.far.vertices.count else{throw Failure.invalid("far index")};let v=parsed.far.vertices.offset+idx*40;a.append((6...9).map{word(v+4*$0)})};guard a[0]==a[1],a[1]==a[2] else{throw Failure.invalid("far anchor triangle")}}
        guard anchorSet.count==9,s.reduce(0,{$0+$1.points.count})==Spec.haloCount,s.filter({$0.points.count==0}).count==19,descriptorCount==106,cursor==binary.count else{throw Failure.invalid("resource bounds")}
        func buffer(_ d:Data,_ label:String)throws->MTLBuffer {guard let b=d.withUnsafeBytes({ p -> MTLBuffer? in guard let base=p.baseAddress else{return nil};return device.makeBuffer(bytes:base,length:p.count,options:.storageModeShared)}) else{throw Failure.invalid(label)};b.label=label;return b}
        let texDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);texDesc.storageMode = .shared;texDesc.usage = .shaderRead
        guard let tex=device.makeTexture(descriptor:texDesc),let cb=queue.makeCommandBuffer(),let blit=cb.makeBlitCommandEncoder() else{throw Failure.invalid("source rough texture")}
        roughBytes.withUnsafeBytes{p in tex.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:p.baseAddress!,bytesPerRow:512*4)};blit.generateMipmaps(for:tex);blit.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw Failure.invalid("rough mip completion")}
        func pipeline(_ lib:MTLLibrary,_ vs:String,_ fs:String,_ blend:Bool=false,fragmentLibrary:MTLLibrary?=nil)throws->MTLRenderPipelineState {
            let d=MTLRenderPipelineDescriptor();d.label=vs;d.vertexFunction=lib.makeFunction(name:vs);d.fragmentFunction=(fragmentLibrary ?? lib).makeFunction(name:fs);d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float;d.rasterSampleCount=sampleCount
            guard d.vertexFunction != nil,d.fragmentFunction != nil else{throw Failure.invalid(vs)}
            if blend {let c=d.colorAttachments[0]!;c.isBlendingEnabled=true;c.rgbBlendOperation = .add;c.alphaBlendOperation = .add;c.sourceRGBBlendFactor = .sourceAlpha;c.destinationRGBBlendFactor = .one;c.sourceAlphaBlendFactor = .sourceAlpha;c.destinationAlphaBlendFactor = .one}
            return try device.makeRenderPipelineState(descriptor:d)
        }
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState {let d=MTLDepthStencilDescriptor();d.depthCompareFunction=compare;d.isDepthWriteEnabled=write;guard let x=device.makeDepthStencilState(descriptor:d) else{throw Failure.invalid("depth")};return x}
        self.device=device;self.route=route;self.m=parsed;sections=s;lap=SIMD3(endpoint.x,endpoint.y,endpoint.z);payload=try buffer(binary,"layout2 immutable authentic payload");skyVertices=try buffer(skyXYZ,"layout2 actual source sky sphere");skyIndices=try buffer(skyU16,"layout2 source sky complete ring");rough=tex
        let indexes=Layout2RollingRoad<Spec>.sourceIndices
        roadIndices=try buffer(indexes.withUnsafeBufferPointer{Data(buffer:$0)},"layout2 exact constant rolling indices")
        bodyPipeline=try pipeline(oldLibrary,"canyonBodyVertex","canyonBodyFragment");ridgePipeline=try pipeline(sceneLibrary,Spec.ridgeVertex,"layout2RidgeFragment");skyPipeline=try pipeline(sharedLibrary,"saffronSkyVertex",Spec.skyFragment,fragmentLibrary:sceneLibrary);roadPipeline=try pipeline(sharedLibrary,"saffronRoadVertex","saffronRoadFragment");haloPipeline=try pipeline(sharedLibrary,"saffronHaloVertex","saffronHaloFragment",true);farPipeline=try pipeline(sceneLibrary,"layout2FarVertex","layout2FarFragment")
        opaqueDepth=try depth(.less,true);skyDepth=try depth(.lessEqual,false);haloDepth=try depth(.less,false)
    }
    /// Real bundle preflight: an unavailable/corrupted installed resource
    /// cannot even produce the layout2 menu offer. Actual shader/pipeline and
    /// descriptor admission still happen in the one existing live Stage.
    static func packageResourcesReady(bundle:Bundle = .main)->Bool {
        guard Spec.renderPinned else{return false}
        let pins:[(String,String,String)]=[
            (Spec.sceneStem+"FullScenery","json",manifestPin),(Spec.sceneStem+"FullScenery","bin",binaryPin),(Spec.sceneStem+"SourceAppearance","json",appearancePin),
            ("SaffronRough","rgba","23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3"),
            ("SaffronSky","xyz","cd5e66a92d79f998feace9cf6343d16242f19d7dc51c44d9d55f7aa5227de01e"),
            ("SaffronSky","u16","f6499b43b05f93f3008054f5430a01bf657794f25a23d01bdcf08e5a6fa1cf50")]
        for (name,ext,pin) in pins {
            guard let u=bundle.url(forResource:name,withExtension:ext),let raw=try? Data(contentsOf:u,options:.mappedIfSafe),sha(raw)==pin else{return false}
        }
        guard let shared=bundle.url(forResource:"SaffronScene",withExtension:"metallib"),let common=try? Data(contentsOf:shared,options:.mappedIfSafe),common.count>4,common.prefix(4)==Data("MTLB".utf8),
              let u=bundle.url(forResource:Spec.sceneStem+"Scene",withExtension:"metallib"),
              let raw=try? Data(contentsOf:u,options:.mappedIfSafe),raw.count>4,raw.prefix(4)==Data("MTLB".utf8) else{return false}
        guard let device=MTLCreateSystemDefaultDevice(),let lib=try? device.makeLibrary(URL:u),[Spec.skyFragment,Spec.ridgeVertex,"layout2RidgeFragment","layout2FarVertex","layout2FarFragment"].allSatisfy({lib.makeFunction(name:$0) != nil}),let sharedLibrary=try? device.makeLibrary(URL:shared),["saffronRidgeVertex","saffronRidgeFragment","saffronSkyVertex","saffronRoadVertex","saffronRoadFragment","saffronHaloVertex","saffronHaloFragment"].allSatisfy({sharedLibrary.makeFunction(name:$0) != nil}) else{return false}
        return true
    }
    static func load(device:MTLDevice,queue:MTLCommandQueue,oldLibrary:MTLLibrary,sampleCount:Int,stockAsset:SliceAsset)throws->Self {
        guard NativeSoloCanyonPracticeAsset.matches(stockAsset),stockAsset.sourceRevision==ZxcMaterialResource.sourceRevision,
              stockAsset.vehicle.name=="ZXC mobile" else{throw Failure.invalid("stock vehicle reference")}
        func data(_ name:String,_ ext:String)throws->Data {
            guard let u=Bundle.main.url(forResource:name,withExtension:ext) else{throw Failure.invalid("missing "+name+"."+ext)}
            return try Data(contentsOf:u,options:.mappedIfSafe)
        }
        guard let u=Bundle.main.url(forResource:Spec.sceneStem+"Scene",withExtension:"metallib"),let common=Bundle.main.url(forResource:"SaffronScene",withExtension:"metallib")else{throw Failure.invalid("missing layout2 Metal")}
        let lib=try device.makeLibrary(URL:u),shared=try device.makeLibrary(URL:common),config=try GroundedZxcSportLab.configuration(),route=try Route(mode:config.drivetrainMode)
        return try Self(device:device,queue:queue,oldLibrary:oldLibrary,sharedLibrary:shared,sceneLibrary:lib,route:route,
            manifest:data(Spec.sceneStem+"FullScenery","json"),binary:data(Spec.sceneStem+"FullScenery","bin"),appearance:data(Spec.sceneStem+"SourceAppearance","json"),
            roughBytes:data("SaffronRough","rgba"),skyXYZ:data("SaffronSky","xyz"),skyU16:data("SaffronSky","u16"),sampleCount:sampleCount)
    }
    func draw(_ en:MTLRenderCommandEncoder,packet:Packet,camera:NativeRendererMath.Camera,width:Int,height:Int,layers:Layers = .all)throws->Counts {
        try Packet.validate(packet,route:route)
        guard (64...16384).contains(width),(64...16384).contains(height),(0.4...2.4).contains(Double(width)/Double(height)) else{throw Failure.invalid("view")}
        let center=try route.point(at:packet.station,lateral:0),offset=try Layout2RenderDomain<Spec>.offset(station:packet.station,route:route)
        let base=SIMD3(Float(center.x-offset.x),Float(center.y-offset.y),Float(center.z-offset.z));let eye=camera.eye,view=NativeRendererMath.vector4
        guard simd_length(eye-base)<20 else{throw Failure.invalid("camera corridor")}
        let f=CanyonFrustum(camera:camera),fog=SIMD3<Float>(Spec.fog[0],Spec.fog[1],Spec.fog[2])
        var counts=Counts(),bodyU=CanyonSceneryUniforms(viewProjection:camera.viewProjection,translationDepth:.zero,eyeRange:view(eye,335),fogColorNear:view(fog,23),fogEndScreen:SIMD4(281.4,Float(height),0,0))
        var sceneU=SceneUniforms(vp:camera.viewProjection,centerDepth:.zero,eyeRange:view(eye,335),tintAngle:.zero,lowClock:SIMD4(Spec.skyLow[0],Spec.skyLow[1],Spec.skyLow[2],Float(packet.time)),highHeight:SIMD4(Spec.skyHigh[0],Spec.skyHigh[1],Spec.skyHigh[2],Float(height)))
        en.setDepthStencilState(opaqueDepth);en.setCullMode(.none)
        func translated(_ s:Section)throws->SIMD3<Float> {
            let e=SIMD3(Double(eye.x),Double(eye.y),Double(eye.z)),v=floor(simd_dot(e-s.center,lap)/simd_length_squared(lap)+0.5)
            guard v.isFinite,(-1...1).contains(v) else{throw Failure.invalid("nearest cycle")};return SIMD3(Float(lap.x*v),Float(lap.y*v),Float(lap.z*v))
        }
        if layers.contains(.body){
            en.setRenderPipelineState(bodyPipeline)
            for s in sections {let t=try translated(s);guard let range=s.body.visibleIndices(in:f,translation:t) else{continue};bodyU.translationDepth=view(t,0);en.setVertexBytes(&bodyU,length:128,index:1);en.setFragmentBytes(&bodyU,length:128,index:1);en.setVertexBuffer(payload,offset:s.vertices.offset,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint16,indexBuffer:payload,indexBufferOffset:s.indices.offset+range.lowerBound*2);counts.bodyDraws+=1;counts.bodyTriangles+=range.count/3}
        }
        if layers.contains(.road){
            let road=try Layout2RollingRoad<Spec>.build(packet:packet,route:route),theta=Float(road.heading),c=cos(theta),s=sin(theta)
            // Inverse of source mountainRibbon coordinate transform, exact basis.
            let transform=simd_float4x4(columns:(SIMD4(c,0,s,0),SIMD4(0,1,0,0),SIMD4(-s,0,c,0),view(base,1)))
            let v=eye-base,localEye=SIMD3(v.x*c+v.z*s,v.y,v.z*c-v.x*s),lamp=Layout2Lamp.make(packet),o=lamp.origin,q=lamp.spread
            var u=RoadUniforms(clipFromRoad:camera.viewProjection*transform,eyeRange:view(localEye,335),horizonDistance:SIMD4(Spec.horizon[0],Spec.horizon[1],Spec.horizon[2],Float(packet.station.truncatingRemainder(dividingBy:960))),stationTail:SIMD4(Float(packet.station.truncatingRemainder(dividingBy:2400)),Float(2400-packet.station),Float(packet.lateral),Float(packet.relativeYaw)),lampOrigin:SIMD4(Float(o.x),Float(o.y),Float(o.z),Float(o.w)),lampSpreadBrake:SIMD4(Float(q.x),Float(q.y),Float(q.z),Float(packet.brake)),viewport:SIMD4(Float(width),Float(height),0,0))
            var raw=[Float]();raw.reserveCapacity(road.vertices.count*6);for v in road.vertices{raw.append(contentsOf:[v.xyz.x,v.xyz.y,v.xyz.z,v.uv.x,v.uv.y,v.along])}
            guard let vb=raw.withUnsafeBytes({p -> MTLBuffer? in guard let b=p.baseAddress else{return nil};return device.makeBuffer(bytes:b,length:p.count,options:.storageModeShared)}) else{throw Failure.invalid("rolling road allocation")}
            en.setRenderPipelineState(roadPipeline);en.setVertexBuffer(vb,offset:0,index:0);en.setVertexBytes(&u,length:160,index:1);en.setFragmentBytes(&u,length:160,index:1);en.setFragmentTexture(rough,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:road.indices.count,indexType:.uint16,indexBuffer:roadIndices,indexBufferOffset:0);counts.roadTriangles=road.indices.count/3
        }
        if layers.contains(.ridge){
            en.setRenderPipelineState(ridgePipeline)
            for l in m.skyline.layers.reversed(){
                guard Spec.ridgeTints.indices.contains(l.layer),Spec.ridgeScale.indices.contains(l.layer) else{throw Failure.invalid("ridge layer")}
                let t=Spec.ridgeTints[l.layer];sceneU.tintAngle=SIMD4(t[0],t[1],t[2],Spec.ridgeRotation);sceneU.highHeight.w=Spec.ridgeScale[l.layer]
                sceneU.centerDepth=SIMD4(base.x+Float(sin(packet.station*0.00095)*Double(l.layer)*7),base.y,base.z,Float((1+l.sourceClipDepthGL)/2));en.setVertexBytes(&sceneU,length:144,index:1);en.setVertexBuffer(payload,offset:l.vertices.offset,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:m.skyline.indices.count,indexType:.uint16,indexBuffer:payload,indexBufferOffset:m.skyline.indices.offset);counts.ridgeTriangles+=m.skyline.indices.count/3}
        }
        if layers.contains(.far){
            en.setDepthStencilState(opaqueDepth);en.setRenderPipelineState(farPipeline)
            var u=FarUniforms(vp:camera.viewProjection,eyeReach:view(eye,505),lap:SIMD4(Float(lap.x),Float(lap.y),Float(lap.z),0),mistHeight:SIMD4(Spec.farMist[0],Spec.farMist[1],Spec.farMist[2],Float(height)))
            en.setVertexBytes(&u,length:112,index:1);en.setFragmentBytes(&u,length:112,index:1);en.setVertexBuffer(payload,offset:m.far.vertices.offset,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:m.far.indices.count,indexType:.uint16,indexBuffer:payload,indexBufferOffset:m.far.indices.offset);counts.farTriangles=m.far.indices.count/3
        }
        if layers.contains(.sky){
            en.setDepthStencilState(skyDepth);en.setRenderPipelineState(skyPipeline);sceneU.centerDepth=view(eye,1);sceneU.highHeight.w=Float(height);en.setVertexBytes(&sceneU,length:144,index:1);en.setFragmentBytes(&sceneU,length:144,index:1);en.setVertexBuffer(skyVertices,offset:0,index:0);en.setFragmentTexture(rough,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:3264,indexType:.uint16,indexBuffer:skyIndices,indexBufferOffset:0);counts.skyTriangles=1088
        }
        if layers.contains(.halo){
            en.setDepthStencilState(haloDepth);en.setRenderPipelineState(haloPipeline);sceneU.tintAngle.x=1/camera.halfTan.y;sceneU.highHeight.w=Float(height)
            let radius:Float=308.45,forward=camera.axes.forward
            for s in sections where s.points.count>0 {
                let t=try translated(s),localEye=eye-t;var first:Int?,last:Int?
                for (i,b) in s.halo.enumerated(){let d=simd_max(.zero,simd_max(b.min-localEye,localEye-b.max));let farthest=SIMD3(forward.x>=0 ? b.max.x:b.min.x,forward.y>=0 ? b.max.y:b.min.y,forward.z>=0 ? b.max.z:b.min.z);if simd_length_squared(d)<=radius*radius && simd_dot(forward,farthest-localEye)-0.1 >= -0.5 {first=first ?? i;last=i}}
                guard let a=first,let b=last else{continue};let begin=a*8,count=min(s.points.count,(b+1)*8)-begin;guard count>0 else{continue}
                sceneU.centerDepth=view(t,0);en.setVertexBytes(&sceneU,length:144,index:1);en.setVertexBuffer(payload,offset:s.points.offset,index:0);en.drawPrimitives(type:.point,vertexStart:begin,vertexCount:count);counts.haloPoints+=count
            }
        }
        return counts
    }
}
typealias SaltglassRuntimeSceneRenderer=Layout2RuntimeSceneRenderer<SaltglassRouteData>
#endif
