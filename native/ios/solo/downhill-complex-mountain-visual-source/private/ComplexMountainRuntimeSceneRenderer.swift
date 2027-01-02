#if canImport(Metal) && HIGHWAY_NATIVE_COMPLEX_MOUNTAIN_VISUAL && HIGHWAY_NATIVE_ORBITAL_GROUNDED && HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation
import CryptoKit
import Metal
import simd

/// Authenticated original complex route environment renderer, using the
/// existing native camera matrices and Canyon draw-window culling primitives.
/// No menus, Stage, controls, vehicle renderer, physics, or outcome authority.
@MainActor final class ComplexMountainRuntimeSceneRenderer {
    enum Failure:Error {case invalid(String)}
    struct SceneU {
        var vp:simd_float4x4;var translate,eyeRange,fogNear,screen,lap,stationFlags:SIMD4<Float>
        var pose0,pose1,pose2,pose3,pose4,blend:SIMD4<Float>
        mutating func setPose(_ p:[SIMD2<Float>]){precondition(p.count==10);func pair(_ i:Int)->SIMD4<Float>{.init(p[i].x,p[i].y,p[i+1].x,p[i+1].y)};pose0=pair(0);pose1=pair(2);pose2=pair(4);pose3=pair(6);pose4=pair(8)}
    }
    struct RoadU {var clipFromRoad:simd_float4x4;var eyeRange,horizonDistance,stationTail,lampOrigin,lampSpreadBrake,viewport,paintStationDirection:SIMD4<Float>}
    struct Layers:OptionSet {let rawValue:Int;static let body=Self(rawValue:1),road=Self(rawValue:2),far=Self(rawValue:4),sky=Self(rawValue:8),halo=Self(rawValue:16);static let all:Self=[.body,.road,.far,.sky,.halo]}
    /// A named witness omission, not a product settings menu. Source is default.
    enum WitnessControl:Equatable {case source,orbitalAnalyticEarthFallback,eclipseAllStanding}
    struct Counts:Equatable,Codable {var bodyDraws=0,bodyTriangles=0,roadTriangles=0,farTriangles=0,skyTriangles=0,haloPoints=0,closeSections=0,distantSections=0,blendSections=0}
    private struct Window {let from:Int,body:CanyonBodyWindow}
    private struct Section {let descriptor:ComplexMountainSceneData.Section,whole:Window,close:Window?,distant:Window?,halo:[CanyonBounds]}
    let device:MTLDevice,route:ComplexMountainVisualRoute,source:ComplexMountainSceneData
    private let payload,indexBuffer,zeroIDs:MTLBuffer,rough:MTLTexture,earth:MTLTexture?
    private let bodyPS,haloPS,roadPS,farPS,skyPS:MTLRenderPipelineState
    private let solidDepth,skyDepth,haloDepth:MTLDepthStencilState
    private let sections:[Section]
    static let roughPin="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",earthPin="4db8e87a7fbfcc0d56e897b22d0cdfe70597ffc15dacf844a8613180f52846b1"
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    init(device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,route:ComplexMountainVisualRoute,manifest:Data,binary:Data,appearance:Data,roughBytes:Data,earthRGBA:Data?,sampleCount:Int)throws {
        guard [1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),Self.sha(roughBytes)==Self.roughPin,roughBytes.count==512*512*4,MemoryLayout<SceneU>.stride==256,MemoryLayout<RoadU>.stride==176 else{throw Failure.invalid("exact rough or Metal uniform ABI")}
        if route.banked{guard let e=earthRGBA,e.count==2048*1024*4,Self.sha(e)==Self.earthPin else{throw Failure.invalid("original full Earth atlas unavailable/corrupt")}}else{guard earthRGBA==nil else{throw Failure.invalid("foreign Earth atlas on Eclipse")}}
        let data=try ComplexMountainSceneData.decode(route:route,manifest:manifest,binary:binary,appearance:appearance,hash:Self.sha)
        func buffer(_ raw:Data,_ label:String)throws->MTLBuffer {guard let b=raw.withUnsafeBytes({p -> MTLBuffer? in guard let q=p.baseAddress else{return nil};return device.makeBuffer(bytes:q,length:p.count,options:.storageModeShared)})else{throw Failure.invalid(label)};b.label=label;return b}
        func texture(_ bytes:Data,_ w:Int,_ h:Int,_ label:String)throws->MTLTexture {let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:w,height:h,mipmapped:true);d.storageMode = .shared;d.usage = .shaderRead;guard let x=device.makeTexture(descriptor:d),let cb=queue.makeCommandBuffer(),let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid(label)};x.label=label;bytes.withUnsafeBytes {p in x.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:p.baseAddress!,bytesPerRow:w*4)};blit.generateMipmaps(for:x);blit.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw Failure.invalid(label+" mip completion")};return x}
        enum Blend:Equatable{case opaque,alpha,additive}
        func pipeline(_ vs:String,_ fs:String,_ blend:Blend = .opaque)throws->MTLRenderPipelineState {let d=MTLRenderPipelineDescriptor();d.label=vs;d.vertexFunction=library.makeFunction(name:vs);d.fragmentFunction=library.makeFunction(name:fs);d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float;d.rasterSampleCount=sampleCount;guard d.vertexFunction != nil,d.fragmentFunction != nil else{throw Failure.invalid(vs+" / "+fs)};switch blend{case .opaque:break;case .alpha,.additive:let c=d.colorAttachments[0]!;c.isBlendingEnabled=true;c.rgbBlendOperation = .add;c.alphaBlendOperation = .add;c.sourceRGBBlendFactor = .sourceAlpha;c.destinationRGBBlendFactor=blend == .alpha ? .oneMinusSourceAlpha:.one;c.sourceAlphaBlendFactor=blend == .alpha ? .one:.sourceAlpha;c.destinationAlphaBlendFactor=blend == .alpha ? .oneMinusSourceAlpha:.one};return try device.makeRenderPipelineState(descriptor:d)}
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState{let d=MTLDepthStencilDescriptor();d.depthCompareFunction=compare;d.isDepthWriteEnabled=write;guard let s=device.makeDepthStencilState(descriptor:d)else{throw Failure.invalid("depth")};return s}
        func bounds(_ p:ComplexMountainSceneData.Span)throws->[CanyonBounds]{guard let s=data.bounds[p.key] else{throw Failure.invalid("validated window missing")};return s.map{.init(min:$0.min,max:$0.max)}}
        func window(_ w:ComplexMountainSceneData.Window,_ from:Int)throws->Window {.init(from:from,body:try CanyonBodyWindow(bounds:bounds(w.bounds),indexCount:w.sourceIndexCount))}
        var s=[Section]();for q in data.manifest.sections {let whole=try window(q.bodyWindow,0),close=try q.lod.map{try window($0.close.window,$0.close.from)},distant=try q.lod.map{try window($0.distant.window,$0.distant.from)};s.append(.init(descriptor:q,whole:whole,close:close,distant:distant,halo:try bounds(q.haloBounds)))}
        self.device=device;self.route=route;source=data;sections=s;payload=try buffer(binary,"Original \(route.name) immutable author bytes")
        let ix=ComplexMountainRollingRoad.topology(route);indexBuffer=try buffer(ix.withUnsafeBufferPointer{Data(buffer:$0)},"Original \(route.name) rolling u16 topology");zeroIDs=try buffer(Data(repeating:0,count:65536),"Zero ordinary near-body slots")
        rough=try texture(roughBytes,512,512,"Original shared asphalt rough texels");earth=try earthRGBA.map{try texture($0,2048,1024,"Original straight-alpha Blue Marble texels")}
        bodyPS=try pipeline("complexBodyVertex","complexBodyFragment");haloPS=try pipeline("complexHaloVertex","complexHaloFragment",.additive);roadPS=try pipeline("complexRoadVertex","complexRoadFragment");farPS=try route.banked ? pipeline("complexOrbitalFarVertex","complexOrbitalFarFragment"):pipeline("complexEclipseFarVertex","complexEclipseFarFragment",.alpha);skyPS=try route.banked ? pipeline("complexSkyVertex","complexOrbitalSkyFragment"):pipeline("complexSkyVertex","complexEclipseSkyFragment")
        solidDepth=try depth(.less,true);skyDepth=try depth(.lessEqual,false);haloDepth=try depth(.less,false)
    }
    private func bind(_ en:MTLRenderCommandEncoder,_ span:ComplexMountainSceneData.Span?,index:Int)throws {guard let s=span else{throw Failure.invalid("missing validated vertex span")};en.setVertexBuffer(payload,offset:s.offset,index:index)}
    private func submit(_ en:MTLRenderCommandEncoder,_ index:ComplexMountainSceneData.Span?,range:Range<Int>?=nil)throws {guard let i=index else{throw Failure.invalid("missing validated indices")};let r=range ?? (0..<i.count);guard r.lowerBound>=0,r.upperBound<=i.count,r.count>0,r.count%3==0 else{throw Failure.invalid("validated draw range")};en.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:.uint16,indexBuffer:payload,indexBufferOffset:i.offset+2*r.lowerBound)}
    private func uniforms(_ en:MTLRenderCommandEncoder,_ u:inout SceneU){en.setVertexBytes(&u,length:MemoryLayout<SceneU>.stride,index:1);en.setFragmentBytes(&u,length:MemoryLayout<SceneU>.stride,index:1)}
    /// Renderer uses actual caller camera and real typed committed owner;
    /// route-specific camera correction remains a separate pure source seam.
    func draw(_ en:MTLRenderCommandEncoder,packet:ComplexMountainVisualPacket,camera:NativeRendererMath.Camera,width:Int,height:Int,range:Double=335,rear:Bool=false,layers:Layers = .all,witness:WitnessControl = .source)throws->Counts {
        try packet.validate(route);guard (64...16384).contains(width),(64...16384).contains(height),(0.4...2.4).contains(Double(width)/Double(height)),(213...335).contains(range)else{throw Failure.invalid("view")};if witness == .orbitalAnalyticEarthFallback && !route.banked || witness == .eclipseAllStanding && !route.divided{throw Failure.invalid("foreign witness")}
        let offset=try route.translation(packet.station),baseD=packet.centre-offset,worldD=packet.world-offset,base=SIMD3(Float(baseD.x),Float(baseD.y),Float(baseD.z)),world=SIMD3(Float(worldD.x),Float(worldD.y),Float(worldD.z)),eye=camera.eye
        guard [eye.x,eye.y,eye.z].allSatisfy(\.isFinite),simd_length(eye-world)<35 else{throw Failure.invalid("camera detached from committed route pose")}
        let e=SIMD3(Double(eye.x),Double(eye.y),Double(eye.z)),fog=try ComplexMountainVisualFog.make(route:route,aspect:Double(width)/Double(height),range:range),f=CanyonFrustum(camera:camera),fw=NativeRendererMath.vector4
        let phase=packet.station-2400*floor(packet.station/2400),dyn=route.divided ? try ComplexEclipseDynamics.make(station:packet.station,eye:e,lap:source.lap):.inactive
        let palette=SIMD3(Float(fog.colorLinear.x),Float(fog.colorLinear.y),Float(fog.colorLinear.z))
        var u=SceneU(vp:camera.viewProjection,translate:.zero,eyeRange:fw(eye,Float(range)),fogNear:fw(palette,Float(fog.near)),screen:SIMD4(Float(width),Float(height),Float(fog.far),1/camera.halfTan.y),lap:SIMD4(Float(source.lap.x),Float(source.lap.y),Float(source.lap.z),0),stationFlags:SIMD4(Float(phase),1,route.divided ? 1:0,route.banked && witness != .orbitalAnalyticEarthFallback ? 1:0),pose0:.zero,pose1:.zero,pose2:.zero,pose3:.zero,pose4:.zero,blend:dyn.blend)
        u.setPose(witness == .eclipseAllStanding ? dyn.pose.map{.init(0,$0.y)}:dyn.pose)
        var counts=Counts();en.setCullMode(.none)
        // Both actual special source skies hide the old generic three ridge layers.
        // Submit the complete original sphere (no claim of original sky-window optimization).
        if layers.contains(.sky){en.setDepthStencilState(skyDepth);en.setRenderPipelineState(skyPS);uniforms(en,&u);try bind(en,source.manifest.sky.geometry.attributes["position"],index:0);en.setFragmentTexture(route.banked ? earth:rough,index:0);try submit(en,source.manifest.sky.geometry.indices);counts.skyTriangles=2176}
        en.setDepthStencilState(solidDepth)
        if layers.contains(.body){en.setRenderPipelineState(bodyPS);for s in sections {let q=s.descriptor,t=source.translation(section:q,eye:e),tr=SIMD3(Float(t.x),Float(t.y),Float(t.z));var w=s.whole
                if let l=q.lod,let mode=dyn.lod(station:l.station){switch mode{case .close:if let v=s.close{w=v};counts.closeSections+=1;case .distant:if let v=s.distant{w=v};counts.distantSections+=1;case .both:counts.blendSections+=1}}
                guard let visible=w.body.visibleIndices(in:f,translation:tr)else{continue};u.translate=fw(tr,0);uniforms(en,&u);try bind(en,q.body.attributes["position"],index:0);try bind(en,q.body.attributes["color"],index:2);if route.divided{try bind(en,q.body.attributes["eclipseId"],index:3)}else{en.setVertexBuffer(zeroIDs,offset:0,index:3)};let r=visible.lowerBound+w.from..<visible.upperBound+w.from;try submit(en,q.body.indices,range:r);counts.bodyDraws+=1;counts.bodyTriangles+=r.count/3}
        }
        if layers.contains(.road){let road=try ComplexMountainRollingRoad.build(packet:packet,route:route,rear:rear),h=Float(road.heading),c=cos(h),s=sin(h),transform=simd_float4x4(columns:(SIMD4(c,0,s,0),SIMD4(0,1,0,0),SIMD4(-s,0,c,0),fw(base,1))),v=eye-base,localEye=SIMD3(v.x*c+v.z*s,v.y,v.z*c-v.x*s),lamp=ComplexMountainLamp.make(packet),o=lamp.origin,q=lamp.spread
            let hsrgb=SIMD3(Float(fog.horizonSRGB.x),Float(fog.horizonSRGB.y),Float(fog.horizonSRGB.z))
            var r=RoadU(clipFromRoad:camera.viewProjection*transform,eyeRange:fw(localEye,Float(range)),horizonDistance:fw(hsrgb,Float(packet.station.truncatingRemainder(dividingBy:960))),stationTail:SIMD4(Float(phase),Float(2400-packet.station),Float(packet.lateral),Float(packet.relativeYaw)),lampOrigin:SIMD4(Float(o.x),Float(o.y),Float(o.z),Float(o.w)),lampSpreadBrake:SIMD4(Float(q.x),Float(q.y),Float(q.z),Float(packet.brake)),viewport:SIMD4(Float(width),Float(height),0,0),paintStationDirection:SIMD4(Float(route.index-10),Float(phase),1,rear ? -1:1))
            var raw=[Float]();raw.reserveCapacity(road.vertices.count*6);for v in road.vertices{raw.append(contentsOf:[v.xyz.x,v.xyz.y,v.xyz.z,v.uv.x,v.uv.y,v.along])};guard let vb=raw.withUnsafeBytes({p -> MTLBuffer? in guard let b=p.baseAddress else{return nil};return device.makeBuffer(bytes:b,length:p.count,options:.storageModeShared)})else{throw Failure.invalid("original rolling road allocation")}
            en.setRenderPipelineState(roadPS);en.setVertexBuffer(vb,offset:0,index:0);en.setVertexBytes(&r,length:MemoryLayout<RoadU>.stride,index:1);en.setFragmentBytes(&r,length:MemoryLayout<RoadU>.stride,index:1);en.setFragmentTexture(rough,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:road.indices.count,indexType:.uint16,indexBuffer:indexBuffer,indexBufferOffset:0);counts.roadTriangles=road.indices.count/3
        }
        // Original Orbital far is opaque renderOrder 90, AFTER the near
        // geometry/road. Eclipse transparent far is renderOrder -100 among
        // transparent objects, so it too follows opaque and precedes halos.
        // Keep real depth write and standard alpha over the already drawn
        // source scene, not alpha blending over the clear/background first.
        if layers.contains(.far){let g=source.manifest.far.geometry;en.setRenderPipelineState(farPS);uniforms(en,&u);try bind(en,g.attributes["position"],index:0);try bind(en,g.attributes[route.banked ? "orbitalProfile":"color"],index:2);try bind(en,g.attributes[route.banked ? "orbitalAnchor":"farAnchor"],index:3);try submit(en,g.indices);counts.farTriangles=g.indices!.count/3}
        if layers.contains(.halo){en.setDepthStencilState(haloDepth);en.setRenderPipelineState(haloPS);let radius=Float(0.92*range+0.25),forward=camera.axes.forward
            for s in sections{let q=s.descriptor,t=source.translation(section:q,eye:e),tr=SIMD3(Float(t.x),Float(t.y),Float(t.z)),local=eye-tr;var first:Int?,last:Int?
                // Original contiguous point-cloud prefix/suffix trimming with swept bounds. No point reordering.
                for (i,b) in s.halo.enumerated(){let d=simd_max(.zero,simd_max(b.min-local,local-b.max)),farthest=SIMD3(forward.x>=0 ? b.max.x:b.min.x,forward.y>=0 ? b.max.y:b.min.y,forward.z>=0 ? b.max.z:b.min.z);if simd_length_squared(d)<=radius*radius && simd_dot(forward,farthest-local)-0.1 >= -0.5{first=first ?? i;last=i}}
                guard let a=first,let b=last,let p=q.halo.attributes["position"]else{continue};let begin=a*8,count=min(p.count,(b+1)*8)-begin;guard count>0 else{continue};u.translate=fw(tr,0);uniforms(en,&u);try bind(en,p,index:0);try bind(en,q.halo.attributes["extent"],index:2);try bind(en,q.halo.attributes["tint"],index:3);if route.divided{try bind(en,q.halo.attributes["eclipseId"],index:4)}else{en.setVertexBuffer(zeroIDs,offset:0,index:4)};en.drawPrimitives(type:.point,vertexStart:begin,vertexCount:count);counts.haloPoints+=count}
        }
        return counts
    }
}
#endif
