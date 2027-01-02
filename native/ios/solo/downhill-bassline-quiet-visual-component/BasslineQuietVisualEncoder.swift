#if canImport(Metal) && HIGHWAY_NATIVE_BASSLINE_ROUTE && HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS
import Foundation
import Metal
import simd
struct BasslineQuietVisualLayers:OptionSet {
    let rawValue:Int
    static let body=Self(rawValue:1),road=Self(rawValue:2),sky=Self(rawValue:4),far=Self(rawValue:8),halo=Self(rawValue:16),meters=Self(rawValue:32),kinetic=Self(rawValue:64),atelier=Self(rawValue:128),district=Self(rawValue:256)
    static let all:Self=[.body,.road,.sky,.far,.halo,.meters,.kinetic,.atelier,.district]
}
/// Standalone source material *component*, not a Stage, game, solver or
/// public route offer. It shares the existing native rolling-road, frustum,
/// lamp, camera and validated grounded packet contracts. No audio input.
@MainActor final class BasslineQuietVisualEncoder {
    enum Fault:Error{case refused(String)}
    struct Counts:Equatable,Codable{var bodyTriangles=0,roadTriangles=0,skyTriangles=0,farTriangles=0,haloPoints=0,meterTriangles=0,kineticTriangles=0,atelierInstances=0,atelierTriangles=0,districtInstances=0,districtTriangles=0,visualRibbonTriangles=0}
    struct SceneU{var vp:simd_float4x4;var centerDepth,eyeRange,tintAngle,lowClock,highHeight:SIMD4<Float>}
    struct RoadU{var clipFromRoad:simd_float4x4;var eyeRange,horizonDistance,stationTail,lampOrigin,lampSpreadBrake,viewport:SIMD4<Float>}
    struct FarU{var vp:simd_float4x4;var eyeReach,lap,mistHeight:SIMD4<Float>}
    struct AuxU{var vp,view:simd_float4x4;var eyeRange,lap,control:SIMD4<Float>}
    struct PreparedSection{let s:BasslineQuietVisualResources.Section,window:CanyonBodyWindow,center:SIMD3<Double>}
    struct Pack{let meta:BasslineQuietVisualResources.Pack,buffer:MTLBuffer}
    let device:MTLDevice,route:BasslinePassRoute
    private let asset:BasslineQuietVisualResources,body:MTLBuffer,sections:[PreparedSection],packs:[String:Pack],roadIX,skyXYZ,skyIX:MTLBuffer,rough:MTLTexture,lap:SIMD3<Double>
    private let bodyPS,roadPS,skyPS,farPS,haloPS,meterPS,kineticPS,atelierPS,districtPS,visualRibbonPS:MTLRenderPipelineState
    private let opaque,skyDepth,haloDepth:MTLDepthStencilState
    private var cityOwner=BasslineQuietVisualResources.CityPlacementOwner()
    private static let quiet=BasslineQuietVisualResources.QuietContext()
    init(device:MTLDevice,queue:MTLCommandQueue,quietLibrary:MTLLibrary,sharedLibrary:MTLLibrary,route:BasslinePassRoute,asset:BasslineQuietVisualResources,roughBytes:Data,skyPositions:Data,skyIndices:Data,sampleCount:Int=1)throws {
        guard BasslineRouteData.renderPinned,route.index==16,route.id=="ridge16",route.layout==2,route.direction==1,[1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),asset.counts.sceneSpans==123,asset.counts.auxiliarySpans==53,
              try BasslineQuietVisualResources.digest(roughBytes)=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",roughBytes.count==512*512*4,
              try BasslineQuietVisualResources.digest(skyPositions)=="cd5e66a92d79f998feace9cf6343d16242f19d7dc51c44d9d55f7aa5227de01e",skyPositions.count==627*12,
              try BasslineQuietVisualResources.digest(skyIndices)=="f6499b43b05f93f3008054f5430a01bf657794f25a23d01bdcf08e5a6fa1cf50",skyIndices.count==3264*2,
              MemoryLayout<SceneU>.stride==144,MemoryLayout<RoadU>.stride==160,MemoryLayout<FarU>.stride==112,MemoryLayout<AuxU>.stride==176,MemoryLayout<CanyonSceneryUniforms>.stride==128 else{throw Fault.refused("quiet exact source resources / MSL layouts")}
        func buffer(_ d:Data,_ label:String)throws->MTLBuffer{guard let o=d.withUnsafeBytes({p->MTLBuffer? in guard let a=p.baseAddress else{return nil};return device.makeBuffer(bytes:a,length:p.count,options:.storageModeShared)})else{throw Fault.refused(label)};o.label=label;return o}
        func state(_ vs:String,_ fs:String,_ v:MTLLibrary,_ f:MTLLibrary,blend:Int=0)throws->MTLRenderPipelineState{
            let d=MTLRenderPipelineDescriptor();d.label=vs;d.vertexFunction=v.makeFunction(name:vs);d.fragmentFunction=f.makeFunction(name:fs);d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float;d.rasterSampleCount=sampleCount;guard d.vertexFunction != nil,d.fragmentFunction != nil else{throw Fault.refused("missing quiet original shader "+vs+"/"+fs)}
            if blend != 0 {let c=d.colorAttachments[0]!;c.isBlendingEnabled=true;c.rgbBlendOperation = .add;c.alphaBlendOperation = .add;c.sourceRGBBlendFactor = .sourceAlpha;c.destinationRGBBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha;c.sourceAlphaBlendFactor=blend==2 ? .sourceAlpha:.one;c.destinationAlphaBlendFactor=blend==2 ? .one:.oneMinusSourceAlpha}
            return try device.makeRenderPipelineState(descriptor:d)
        }
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState{let d=MTLDepthStencilDescriptor();d.depthCompareFunction=compare;d.isDepthWriteEnabled=write;guard let x=device.makeDepthStencilState(descriptor:d)else{throw Fault.refused("depth")};return x}
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);td.storageMode = .shared;td.usage = .shaderRead
        guard let t=device.makeTexture(descriptor:td),let cb=queue.makeCommandBuffer(),let blit=cb.makeBlitCommandEncoder()else{throw Fault.refused("source rough texture")};roughBytes.withUnsafeBytes{p in t.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:p.baseAddress!,bytesPerRow:512*4)};blit.generateMipmaps(for:t);blit.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw Fault.refused("source rough mip completion")}
        let bytes=[UInt8](asset.payload);func float(_ a:Int)->Float{Float(bitPattern:UInt32(bytes[a])|UInt32(bytes[a+1])<<8|UInt32(bytes[a+2])<<16|UInt32(bytes[a+3])<<24)}
        var ss:[PreparedSection]=[]
        for s in asset.scene.sections{let w=s.body.windows;var bounds:[CanyonBounds]=[];for i in 0..<w.count{let o=w.offset+i*24;let b=CanyonBounds(min:SIMD3(float(o),float(o+4),float(o+8)),max:SIMD3(float(o+12),float(o+16),float(o+20)));guard b.valid else{throw Fault.refused("source body window")};bounds.append(b)};let q=try route.point(at:Double(s.first+60),lateral:0);guard s.center.count==3,zip(s.center,[q.x,q.y,q.z]).allSatisfy({abs($0.0-$0.1)<1e-8})else{throw Fault.refused("source section anchor")};ss.append(.init(s:s,window:try CanyonBodyWindow(bounds:bounds,indexCount:s.body.indices.count),center:SIMD3(q.x,q.y,q.z)))}
        var aux:[String:Pack]=[:];for (n,raw) in asset.auxiliary{guard let m=asset.layers.geometryPacks[n]else{throw Fault.refused("aux descriptor")};aux[n] = .init(meta:m,buffer:try buffer(raw,n))}
        self.device=device;self.route=route;self.asset=asset;sections=ss;packs=aux;body=try buffer(asset.payload,"exact Bassline schema4 body signal/far register/fold");rough=t;skyXYZ=try buffer(skyPositions,"source sphere XYZ");skyIX=try buffer(skyIndices,"source sphere complete ring")
        let ix=BasslineQuietRollingRoad.sourceIndices;roadIX=try buffer(ix.withUnsafeBufferPointer{Data(buffer:$0)},"source rolling road index")
        let end=try route.point(at:2400,lateral:0);lap=SIMD3(end.x,end.y,end.z)
        bodyPS=try state("basslineQuietBodyVertex","basslineQuietBodyFragment",quietLibrary,quietLibrary);roadPS=try state("saffronRoadVertex","basslineQuietRoadFragment",sharedLibrary,quietLibrary);skyPS=try state("saffronSkyVertex","basslineQuietSkyFragment",sharedLibrary,quietLibrary);farPS=try state("basslineQuietFarVertex","basslineQuietFarFragment",quietLibrary,quietLibrary,blend:1);haloPS=try state("saffronHaloVertex","saffronHaloFragment",sharedLibrary,sharedLibrary,blend:2)
        meterPS=try state("basslineQuietMeterVertex","basslineQuietMeterFragment",quietLibrary,quietLibrary);kineticPS=try state("basslineQuietKineticVertex","basslineQuietKineticFragment",quietLibrary,quietLibrary);atelierPS=try state("basslineQuietAtelierVertex","basslineQuietAtelierFragment",quietLibrary,quietLibrary);districtPS=try state("basslineQuietDistrictVertex","basslineQuietDistrictFragment",quietLibrary,quietLibrary,blend:1);visualRibbonPS=try state("basslineQuietVisualRibbonVertex","basslineQuietVisualRibbonFragment",quietLibrary,quietLibrary,blend:2)
        opaque=try depth(.less,true);skyDepth=try depth(.lessEqual,false);haloDepth=try depth(.less,false)
    }
    /// A frame must come from the already committed grounded solver and its
    /// original camera; neither the resource nor this routine can advance it.
    /// Synthetic ribbon visibility is a private source-only visual probe.
    func encode(_ en:MTLRenderCommandEncoder,packet:BasslineQuietRuntimePacket,camera:NativeRendererMath.Camera,width:Int,height:Int,detail:Double=2,syntheticRibbonVisibility:Bool=false,layers:BasslineQuietVisualLayers = .all)throws->Counts {
        try BasslineQuietRuntimePacket.validate(packet,route:route);guard (64...16384).contains(width),(64...16384).contains(height),(0.4...2.4).contains(Double(width)/Double(height)),[0.0,1.0,2.0].contains(detail),Self.quiet.spectralBands.allSatisfy({$0==0}),!Self.quiet.actualAudio,(layers.rawValue & ~BasslineQuietVisualLayers.all.rawValue)==0 else{throw Fault.refused("bounded quiet visual frame")}
        let center=try route.point(at:packet.station,lateral:0),offset=try BasslineQuietRenderDomain.offset(station:packet.station,route:route),base=SIMD3(Float(center.x-offset.x),Float(center.y-offset.y),Float(center.z-offset.z)),eye=camera.eye,v4=NativeRendererMath.vector4
        guard simd_length(eye-base)<25 else{throw Fault.refused("source camera corridor")};let eyeD=SIMD3(Double(eye.x),Double(eye.y),Double(eye.z)),lapF=SIMD3(Float(lap.x),Float(lap.y),Float(lap.z)),frustum=CanyonFrustum(camera:camera),fog=SIMD3<Float>(BasslineRouteData.fog[0],BasslineRouteData.fog[1],BasslineRouteData.fog[2]),atReach:Float=detail<0.5 ? 102:detail<1.5 ? 162:196
        var c=Counts(),scene=SceneU(vp:camera.viewProjection,centerDepth:.zero,eyeRange:v4(eye,335),tintAngle:.zero,lowClock:SIMD4(BasslineRouteData.skyLow[0],BasslineRouteData.skyLow[1],BasslineRouteData.skyLow[2],Float(packet.time)),highHeight:SIMD4(BasslineRouteData.skyHigh[0],BasslineRouteData.skyHigh[1],BasslineRouteData.skyHigh[2],Float(height))),u=AuxU(vp:camera.viewProjection,view:NativeRendererMath.view(eye:eye,axes:camera.axes),eyeRange:v4(eye,335),lap:v4(lapF,0),control:SIMD4(atReach,0,0,Float(height)))
        func translated(_ s:PreparedSection)throws->SIMD3<Float>{let n=floor(simd_dot(eyeD-s.center,lap)/simd_length_squared(lap)+0.5);guard n.isFinite,(-1...1).contains(n)else{throw Fault.refused("nearest period")};return lapF*Float(n)}
        func p(_ n:String)throws->Pack{guard let x=packs[n]else{throw Fault.refused("missing exact visual pack "+n)};return x}
        func bind(_ pack:Pack,_ n:String,_ index:Int)throws{guard let s=pack.meta.attributes[n]else{throw Fault.refused("missing exact source attribute "+n)};en.setVertexBuffer(pack.buffer,offset:s.offset,index:index)}
        func drawPack(_ pack:Pack,_ n:Int=1){en.drawIndexedPrimitives(type:.triangle,indexCount:pack.meta.indices,indexType:.uint16,indexBuffer:pack.buffer,indexBufferOffset:pack.meta.index.offset,instanceCount:n)}
        func buf<T>(_ a:[T])throws->MTLBuffer{guard let b=a.withUnsafeBufferPointer({p->MTLBuffer? in guard let v=p.baseAddress,p.count>0 else{return nil};return device.makeBuffer(bytes:v,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)})else{throw Fault.refused("visual instance/rolling buffer")};return b}
        func aux(_ pipe:MTLRenderPipelineState){en.setRenderPipelineState(pipe);en.setVertexBytes(&u,length:176,index:1);en.setFragmentBytes(&u,length:176,index:1)}
        en.setDepthStencilState(opaque);en.setCullMode(.none);en.setRenderPipelineState(bodyPS)
        var bodyU=CanyonSceneryUniforms(viewProjection:camera.viewProjection,translationDepth:.zero,eyeRange:v4(eye,335),fogColorNear:v4(fog,34.2),fogEndScreen:SIMD4(298.40125,Float(height),0,0))
        if layers.contains(.body){
        for s in sections{let t=try translated(s);guard let range=s.window.visibleIndices(in:frustum,translation:t)else{continue};bodyU.translationDepth=v4(t,0);en.setVertexBytes(&bodyU,length:128,index:1);en.setFragmentBytes(&bodyU,length:128,index:1);en.setVertexBuffer(body,offset:s.s.body.vertices.offset,index:0);en.setVertexBuffer(body,offset:s.s.body.signal.offset,index:2);en.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint16,indexBuffer:body,indexBufferOffset:s.s.body.indices.offset+range.lowerBound*2);c.bodyTriangles+=range.count/3}
        }
        if layers.contains(.road){
        let road=try BasslineQuietRollingRoad.build(packet:packet,route:route),theta=Float(road.heading),co=cos(theta),sn=sin(theta),transform=simd_float4x4(columns:(SIMD4(co,0,sn,0),SIMD4(0,1,0,0),SIMD4(-sn,0,co,0),v4(base,1))),v=eye-base,localEye=SIMD3(v.x*co+v.z*sn,v.y,v.z*co-v.x*sn),lamp=Layout2Lamp.make(packet),o=lamp.origin,q=lamp.spread
        var ru=RoadU(clipFromRoad:camera.viewProjection*transform,eyeRange:v4(localEye,335),horizonDistance:SIMD4(BasslineRouteData.horizon[0],BasslineRouteData.horizon[1],BasslineRouteData.horizon[2],Float(packet.station.truncatingRemainder(dividingBy:960))),stationTail:SIMD4(Float(packet.station.truncatingRemainder(dividingBy:2400)),Float(2400-packet.station),Float(packet.lateral),Float(packet.relativeYaw)),lampOrigin:SIMD4(Float(o.x),Float(o.y),Float(o.z),Float(o.w)),lampSpreadBrake:SIMD4(Float(q.x),Float(q.y),Float(q.z),Float(packet.brake)),viewport:SIMD4(Float(width),Float(height),0,0))
        var raw:[Float]=[];raw.reserveCapacity(road.vertices.count*6);for x in road.vertices{raw.append(contentsOf:[x.xyz.x,x.xyz.y,x.xyz.z,x.uv.x,x.uv.y,x.along])};en.setRenderPipelineState(roadPS);en.setVertexBuffer(try buf(raw),offset:0,index:0);en.setVertexBytes(&ru,length:160,index:1);en.setFragmentBytes(&ru,length:160,index:1);en.setFragmentTexture(rough,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:road.indices.count,indexType:.uint16,indexBuffer:roadIX,indexBufferOffset:0);c.roadTriangles=road.indices.count/3
        }
        // Source opaque close/mid structures before the far transparent tiers.
        if layers.contains(.meters){
        let meter=try p("BasslineMeters");aux(meterPS);try bind(meter,"position",0);try bind(meter,"color",2);try bind(meter,"meter",3);try bind(meter,"stationAnchor",4);drawPack(meter);c.meterTriangles=meter.meta.triangles
        }
        if layers.contains(.kinetic){
        let kinetic=try p("BasslineKinetic");aux(kineticPS);for (n,i) in [("position",0),("color",2),("kineticAnchor",3),("kineticBasis",4),("kineticSignal",5),("kineticJoint",6)]{try bind(kinetic,n,i)};drawPack(kinetic);c.kineticTriangles=kinetic.meta.triangles
        }
        let instance=try BasslineQuietVisualResources.atelier(data:asset.layers.kinetic,route:route,eye:eyeD,detail:detail)
        if layers.contains(.atelier){
        for n in ["tower","ribbon","crystal"]{let a=instance[n] ?? [];if a.isEmpty{continue};let pack=try p("BasslineAtelier-"+n);aux(atelierPS);try bind(pack,"position",0);try bind(pack,"normal",2);try bind(pack,"fittings",3);en.setVertexBuffer(try buf(a.map{SIMD4($0.seat[0],$0.seat[1],$0.seat[2],$0.seat[3])}),offset:0,index:4);en.setVertexBuffer(try buf(a.map{SIMD2($0.basis[0],$0.basis[1])}),offset:0,index:5);drawPack(pack,a.count);c.atelierInstances+=a.count;c.atelierTriangles+=pack.meta.triangles*a.count}
        }
        // Actual original sky is the background, no legacy ridge geometry.
        if layers.contains(.sky){
        en.setDepthStencilState(skyDepth);en.setRenderPipelineState(skyPS);scene.centerDepth=v4(eye,1);en.setVertexBytes(&scene,length:144,index:1);en.setFragmentBytes(&scene,length:144,index:1);en.setVertexBuffer(skyXYZ,offset:0,index:0);en.setFragmentTexture(rough,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:3264,indexType:.uint16,indexBuffer:skyIX,indexBufferOffset:0);c.skyTriangles=1088
        }
        // Original transparent far then district renderOrder=-100/-99, both
        // with depth write/test and normal alpha; register tag is NOT wet.
        if layers.contains(.far){
        en.setDepthStencilState(opaque);en.setRenderPipelineState(farPS);var fu=FarU(vp:camera.viewProjection,eyeReach:v4(eye,505),lap:v4(lapF,0),mistHeight:SIMD4(BasslineRouteData.farMist[0],BasslineRouteData.farMist[1],BasslineRouteData.farMist[2],Float(height)));en.setVertexBytes(&fu,length:112,index:1);en.setFragmentBytes(&fu,length:112,index:1);en.setVertexBuffer(body,offset:asset.scene.far.vertices.offset,index:0);en.drawIndexedPrimitives(type:.triangle,indexCount:asset.scene.far.indices.count,indexType:.uint16,indexBuffer:body,indexBufferOffset:asset.scene.far.indices.offset);c.farTriangles=asset.scene.far.indices.count/3
        }
        let districts=try cityOwner.update(data:asset.layers.city,route:route,eye:eyeD,detail:detail).filter{$0.visible}
        if layers.contains(.district){for place in districts{guard let a=place.model,a.count==16 else{throw Fault.refused("visible district matrix")};let pack=try p("BasslineDistrict-\(place.id)-\(place.lod)");aux(districtPS);try bind(pack,"position",0);try bind(pack,"color",2);try bind(pack,"cityHinge",3);let f=a.map(Float.init),m=simd_float4x4(columns:(SIMD4(f[0],f[1],f[2],f[3]),SIMD4(f[4],f[5],f[6],f[7]),SIMD4(f[8],f[9],f[10],f[11]),SIMD4(f[12],f[13],f[14],f[15])));en.setVertexBuffer(try buf([m]),offset:0,index:4);drawPack(pack);c.districtInstances+=1;c.districtTriangles+=pack.meta.triangles}
        }
        en.setDepthStencilState(haloDepth);en.setRenderPipelineState(haloPS);scene.tintAngle.x=1/camera.halfTan.y;scene.highHeight.w=Float(height)
        if layers.contains(.halo){
        for s in sections where s.s.halos.points.count>0{scene.centerDepth=v4(try translated(s),0);en.setVertexBytes(&scene,length:144,index:1);en.setVertexBuffer(body,offset:s.s.halos.points.offset,index:0);en.drawPrimitives(type:.point,vertexStart:0,vertexCount:s.s.halos.points.count);c.haloPoints+=s.s.halos.points.count}
        }
        if syntheticRibbonVisibility{u.control.y=1;let p=try p("BasslineVisualSoundfield");aux(visualRibbonPS);try bind(p,"position",0);try bind(p,"waveAnchor",2);try bind(p,"waveBasis",3);try bind(p,"waveSignal",4);drawPack(p);c.visualRibbonTriangles=p.meta.triangles}
        return c
    }
}
#endif
