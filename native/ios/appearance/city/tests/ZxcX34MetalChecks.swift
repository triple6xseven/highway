import Foundation
import Metal
import simd

/// Actual device readback with X34's exact GL→Metal player shader. Reference
/// is one combined body (original JS vertex/index order) and independent
/// canonical four wheel + original-order optics draws. No mocked MTLDevice.
@main @MainActor enum ZxcX34MetalChecks {
    typealias H=ZxcAccessoryMetalChecks
    struct Oracle:Decodable {let code:Int,points:[[Float]],indices:[UInt32],spans:Int,wheelPoses:[[[Float]]]}
    /// Independent RGB bits from original Three Color, no copy of native LUT.
    struct FinishOracle:Decodable {
        struct Row:Decodable {let color:UInt32,bits:[UInt32]}
        let colors:[Row]
    }
    static func main()throws {
        let args=CommandLine.arguments
        try H.check(args.count==7,"expected pack, old library, X34 library, stock, optics, JS oracle dir")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw H.Failure(message:"actual Metal device required")}
        func url(_ i:Int)->URL{URL(fileURLWithPath:args[i])}
        let lib=try device.makeLibrary(URL:url(3)),legacy=try device.makeLibrary(URL:url(2))
        let base=try ZxcMaterialResource.load(baseURL:url(4),sidecarURL:url(5),revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        let target=try H.Target(device)
        func buffer<T>(_ items:[T])throws->MTLBuffer {
            guard let b=items.withUnsafeBufferPointer({p -> MTLBuffer? in
                guard let start=p.baseAddress,!items.isEmpty else{return nil}
                return device.makeBuffer(bytes:start,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)
            })else{throw H.Failure(message:"reference buffer")}
            return b
        }
        let stock=try ZxcCityOpaqueKit.SourceBuffers(vertices:buffer(base.opaqueVertices),indices:buffer(base.opaqueIndices))
        let opticV=try buffer(base.opticalVertices)
        let opticI=try buffer([0..<1968,2736..<3564,1968..<2736,3564..<4392].flatMap{Array(base.opticalIndices[$0])})
        func state(optic:Bool)throws->(MTLRenderPipelineState,MTLDepthStencilState) {
            let name=optic ? "Optical":"Opaque"
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=lib.makeFunction(name:"zxcAdvanced"+name+"Vertex")
            p.fragmentFunction=lib.makeFunction(name:"zxcAdvanced"+name+"Fragment")
            p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            p.colorAttachments[0].isBlendingEnabled=optic
            if optic{
                p.colorAttachments[0].sourceRGBBlendFactor = .one;p.colorAttachments[0].sourceAlphaBlendFactor = .one
                p.colorAttachments[0].destinationRGBBlendFactor = .oneMinusSourceAlpha;p.colorAttachments[0].destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled = !optic
            guard let ds=device.makeDepthStencilState(descriptor:d)else{throw H.Failure(message:"depth")}
            return (try device.makeRenderPipelineState(descriptor:p),ds)
        }
        let opaque=try state(optic:false),optic=try state(optic:true)
        func store(_ version:String,mode:ZxcAccessoryMetal.RenderMode = .boundOpaqueOnly)throws->ZxcAccessoryKitStore{
            let folder=url(1).appendingPathComponent(version)
            return try ZxcAccessoryKitStore(manifest:Data(contentsOf:folder.appendingPathComponent("catalog.json")),
                     root:folder,device:device,library:mode == .standalone ? legacy:lib,color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:mode)
        }
        let a=try store("a"),b=try store("b"),oldPipeline=try store("a",mode:.standalone)
        try H.check(a.standalonePipelineCount==0 && b.standalonePipelineCount==0 && oldPipeline.standalonePipelineCount==1,"bound-only store constructed legacy PSO")
        let factoryFinish=try NativeVehicleFinish.stock(vehicleID:31)
        let paintOnly=try factoryFinish.custom(0xA14AFF)
        let paintAndRim=try paintOnly.selectingRim(2)
        let oracle=try JSONDecoder().decode(FinishOracle.self,from:Data(contentsOf:url(6).appendingPathComponent("finish.json")))
        try H.check(oracle.colors.count==4352,"incomplete independent original finish data")
        var gray=[UInt32:Float]()
        for row in oracle.colors {
            let r=row.color>>16,g=row.color>>8&255,b=row.color&255
            if r==g && g==b {
                try H.check(row.bits.count==4 && row.bits[0]==row.bits[1] && row.bits[1]==row.bits[2] && row.bits[3]==0x3f800000,
                            "invalid grayscale source bits")
                gray[r]=Float(bitPattern:row.bits[0])
            }
        }
        try H.check(gray.count==256,"incomplete original channel coverage")
        func linear(_ rgb:UInt32)->SIMD4<Float>{.init(gray[rgb>>16&255]!,gray[rgb>>8&255]!,gray[rgb&255]!,1)}
        // Use explicit source RGB values, not the implementation's paintRGB/rimRGB getters.
        let factory=NativeVehicleFinish.UniformColors(paint:linear(0xc2cbd8),rim:linear(0xffffff))
        let paintReference=NativeVehicleFinish.UniformColors(paint:linear(0xa14aff),rim:linear(0xffffff))
        let bothReference=NativeVehicleFinish.UniformColors(paint:linear(0xa14aff),rim:linear(0xffbe5c))
        try H.check(factory.paint==SIMD4(base.paintLinear.x,base.paintLinear.y,base.paintLinear.z,1) && factory.rim==SIMD4(base.rimLinear.x,base.rimLinear.y,base.rimLinear.z,1),"factory color ABI differs")
        let initial=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let owner=try ZxcAppearanceSelectionOwner(store:a,initial:initial,projectedPixels:512)
        let codes=try JSONDecoder().decode([Int].self,from:Data(contentsOf:url(6).appendingPathComponent("codes.json")))
        try H.check(codes==[0,2304,2782,860208,126976],"wrong original witnesses")
        var frames=0,differing=0,stale=0,draws=0,refBytes=0,baseline=[Data](),finishChanged=0,rimChanged=0,boundOnlyRefused=0,colorStaleRefused=0,geometryReuses=0,finishFrames=0,stalePreparations=0
        for code in codes {
            let fixture=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:url(6).appendingPathComponent("\(code).json")))
            let descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode(validating:code))
            let scoped=try a.prepare(descriptor,projectedPixels:512);try H.check(scoped.accessoryDraws==fixture.spans,"original order span count")
            // Recreate the merged ORIGINAL body independently, including mixed
            // source corner order. Runtime never copies this geometry.
            var combined=base.opaqueVertices
            try H.check(fixture.code==code && fixture.points.allSatisfy{$0.count==10 && $0.allSatisfy(\.isFinite)} && fixture.indices.allSatisfy{Int($0)<fixture.points.count},"invalid original oracle")
            combined+=fixture.points.map {v in ZxcOpaqueVertex(position:SIMD4(v[0],v[1],v[2],1),normal:SIMD4(v[3],v[4],v[5],0),finish:SIMD4(v[6],v[7],v[8],v[9]))}
            let mergedBody = (scoped.suppressFactoryWing ? try ZxcBodyPresentation.winglessBodyIndices(base):Array(base.opaqueIndices[0..<45_948])) + fixture.indices.map{$0+UInt32(base.opaqueVertices.count)}
            let mergedV=try buffer(combined),mergedI=try buffer(mergedBody)
            refBytes=max(refBytes,mergedV.length+mergedI.length)
            func select(_ store:ZxcAccessoryKitStore,finish:NativeVehicleFinish?=nil)throws->ZxcAppearanceSelectionOwner.Snapshot {
                let ticket=try owner.request(descriptor,store:store,finish:finish)
                guard let ready=try owner.prepare(ticket,projectedPixels:512),let snap=try owner.commit(ready)else{throw H.Failure(message:"actual look prepare/commit")}
                return snap
            }
            for pose in 0...1 {
                var u=H.frame(center:.init(0,0.65,0),radius:2.55,pose:pose,paint:base.paintLinear,rim:base.rimLinear)
                // H's helper produces native depth. Supply GL clip, just like
                // X34, so the real advanced VS performs the ONE conversion.
                for j in 0..<4 {var col=u.viewProjection[j];col.z=2*col.z-col.w;u.viewProjection[j]=col}
                let chassis=u.model
                let turn=try ZxcNativeWheelRack(angle:pose==0 ? 0.13 : -0.37)
                let frontSpin=pose==0 ? 0.57:1.75,rearSpin=pose==0 ? -0.88:2.49
                func mat(_ w:ZxcNativeWheelTransform)->simd_float4x4 {
                    func f(_ p:SIMD3<Double>,_ w:Float)->SIMD4<Float>{.init(Float(p.x),Float(p.y),Float(p.z),w)}
                    return chassis*simd_float4x4(columns:(f(w.axes.right,0),f(w.axes.up,0),f(w.axes.back,0),f(w.translation,1)))
                }
                try H.check(fixture.wheelPoses.count==2 && fixture.wheelPoses[pose].count==4 && fixture.wheelPoses[pose].allSatisfy{$0.count==16 && $0.allSatisfy(\.isFinite)},"invalid wheel oracle")
                let original=fixture.wheelPoses[pose].map{v -> simd_float4x4 in
                    func col(_ i:Int)->SIMD4<Float>{.init(v[i],v[i+1],v[i+2],v[i+3])}
                    return chassis*simd_float4x4(columns:(col(0),col(4),col(8),col(12)))
                }
                let wheels:ZxcCityOpaqueKit.Wheels
                if let locals=try ZxcBodyPresentation.widenedLocalWheels(stance:scoped.wheelStanceMetres,rack:turn,frontSpin:frontSpin,rearSpin:rearSpin){
                    wheels = .init(fl:mat(locals.frontLeft),fr:mat(locals.frontRight),rl:mat(locals.rearLeft),rr:mat(locals.rearRight))
                }else{wheels = .init(fl:original[0],fr:original[1],rl:original[2],rr:original[3])}
                for (i,w) in [wheels.fl,wheels.fr,wheels.rl,wheels.rr].enumerated(){
                    for col in 0..<4{for row in 0..<4{
                        try H.check(abs(w[col][row]-original[i][col][row])<=0.000001,"independent original wheel/stance/rack mismatch")
                    }}
                }
                if pose==1{u.model.columns.3.y -= 0.035}
                func draw(_ snap:ZxcAppearanceSelectionOwner.Snapshot?,reference:NativeVehicleFinish.UniformColors?=nil,
                          expectsOverride:Bool?=nil)throws->Data{
                    try target.render(queue){e in
                        func bind(_ v:MTLBuffer,_ state:(MTLRenderPipelineState,MTLDepthStencilState),_ back:Bool){
                            e.setRenderPipelineState(state.0);e.setDepthStencilState(state.1);e.setCullMode(back ? .back:.none);e.setFrontFacing(.counterClockwise)
                            e.setVertexBuffer(v,offset:0,index:0)
                        }
                        func indexed(_ uniform:ZxcMaterialUniforms,_ b:MTLBuffer,_ r:Range<Int>,_ m:simd_float4x4){
                            var x=uniform;x.model=m;e.setVertexBytes(&x,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
                            e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:.uint32,indexBuffer:b,indexBufferOffset:r.lowerBound*4)
                        }
                        func fourWheels(_ uniform:ZxcMaterialUniforms){
                            bind(stock.vertices,opaque,false)
                            indexed(uniform,stock.indices,45948..<48660,wheels.fl);indexed(uniform,stock.indices,48660..<51372,wheels.fr)
                            indexed(uniform,stock.indices,51372..<54084,wheels.rl);indexed(uniform,stock.indices,54084..<56796,wheels.rr)
                        }
                        func optics(_ uniform:ZxcMaterialUniforms){
                            bind(opticV,optic,true);indexed(uniform,opticI,0..<4392,uniform.model)
                        }
                        if let reference=reference {
                            var uniform=u;uniform.paint=reference.paint;uniform.rim=reference.rim
                            bind(mergedV,opaque,false);indexed(uniform,mergedI,0..<mergedBody.count,uniform.model)
                            fourWheels(uniform);optics(uniform)
                        }else{
                            guard let snap=snap else{throw H.Failure(message:"missing snapshot")}
                            guard let n=try owner.withAccepted(snap,{_,kit in
                                // Use the identical production boundary to select the
                                // immutable accepted paint/rim for both passes.
                                let finish=ZxcX34FinishBinding.override(snap,stockPaint:u.paint,stockRim:u.rim)
                                if let expected=expectsOverride {try H.check((finish != nil)==expected,"wrong stock fast path")}
                                var uniform=u
                                if let finish{uniform.paint=finish.paint;uniform.rim=finish.rim}
                                let n:Int
                                bind(stock.vertices,opaque,false)
                                if kit.descriptor.equipped == .stock {
                                    // Original X34 stock draw helper: 1 body,
                                    // four wheels, no fitted geometry allocation.
                                    indexed(uniform,stock.indices,0..<45948,uniform.model);fourWheels(uniform);n=5
                                }else{
                                    n=try ZxcCityOpaqueKit.encode(e,kit:kit,source:stock,bodyUniform:uniform,wheels:wheels)
                                }
                                optics(uniform)
                                return n
                            })else{stale+=1;return}
                            try H.check(n==fixture.spans+(scoped.suppressFactoryWing ? 7:5),"wrong actual opaque submissions");draws+=n
                        }
                    }
                }
                let before=owner.capture()!
                let snap=try select(a,finish:factoryFinish),gold=try draw(nil,reference:factory)
                let real=try draw(snap,expectsOverride:false), repeatFrame=try draw(snap,expectsOverride:false)
                let rev=try select(b),equivalent=try draw(rev,expectsOverride:false)
                let staleFrame=try draw(before),clear=try target.render(queue){_ in}
                try H.check(real==gold && real==repeatFrame && real==equivalent,"source merged vs shared opaque or A/A/A-B pixels differed, code=\(code) pose=\(pose)")
                try H.check(staleFrame==clear && H.colors(real)>3,"stale encoded pixels or empty output")
                if code==0{baseline.append(real)}else{let delta=H.changed(real,baseline[pose]);differing+=delta}

                // Same actual X34 shader/pose: request and commit paint-only,
                // paint+rim and reset as independent owner generations.
                // Keep geometry identity exact, then replay A/B stale IDs.
                if code==0 || code==860208 {
                    let beforeCount=b.cachedCount,beforeBytes=b.cachedBytes,geometry=rev.prepared.preparationID
                    let paint=try select(b,finish:paintOnly)
                    try H.check(paint.finish==paintOnly && paint.colors==paintReference && paint.generation>rev.generation,"owner did not publish actual paint")
                    try H.check(paint.prepared.preparationID==geometry,"paint re-prepared geometry");geometryReuses+=1
                    let recolored=try draw(paint,expectsOverride:true),pGold=try draw(nil,reference:paintReference)
                    try H.check(recolored==pGold && H.changed(recolored,equivalent)>0,"paint invisible or diverged from merged reference")
                    finishChanged+=H.changed(recolored,equivalent);finishFrames+=1
                    let both=try select(b,finish:paintAndRim)
                    try H.check(both.finish==paintAndRim && both.colors==bothReference && both.generation>paint.generation,"owner did not publish actual rim")
                    try H.check(both.prepared.preparationID==geometry,"rim re-prepared geometry");geometryReuses+=1
                    let rimmed=try draw(both,expectsOverride:true),rGold=try draw(nil,reference:bothReference)
                    try H.check(rimmed==rGold && H.changed(rimmed,recolored)>0,"rim invisible or diverged from merged reference")
                    rimChanged+=H.changed(rimmed,recolored);finishFrames+=1
                    // A completed older color prepare must not be relabelled
                    // as the new factory reset; this check occurs before GPU.
                    let oldTicket=try owner.request(descriptor,store:b,finish:paintOnly)
                    guard let oldPrepared=try owner.prepare(oldTicket,projectedPixels:512) else{throw H.Failure(message:"old color preparation")}
                    let reset=try select(b,finish:factoryFinish)
                    let refusedOld=try owner.commit(oldPrepared)
                    try H.check(refusedOld==nil && owner.accepts(reset),"stale prepared finish committed");stalePreparations+=1
                    try H.check(reset.prepared.preparationID==geometry && b.cachedCount==beforeCount && b.cachedBytes==beforeBytes && reset.generation>both.generation,"reset prepared geometry or uploaded GPU buffers")
                    geometryReuses+=1
                    let restored=try draw(reset,expectsOverride:false)
                    try H.check(restored==equivalent && reset.finish==factoryFinish && reset.colors==factory,"factory A→B→A differed")
                    finishFrames+=1
                    for old in [rev,paint,both] {
                        let erased=try draw(old)
                        try H.check(erased==clear,"stale finish wrote opaque or optics pixels");colorStaleRefused+=1
                    }
                    // Unsupported stripe cannot silently become the factory
                    // shader; no geometry changed and last accepted finish stays.
                    let stripe=try factoryFinish.togglingStripe()
                    let rejected=try owner.request(descriptor,store:b,finish:stripe)
                    do {
                        _=try owner.prepare(rejected,projectedPixels:512)
                        throw H.Failure(message:"unsupported stripe entered X34 draw")
                    } catch NativeVehicleFinish.Failure.unsupportedStripe {}
                    try H.check(owner.accepts(reset) && b.cachedCount==beforeCount && b.cachedBytes==beforeBytes,"unsupported finish changed active selection")
                    _=try owner.cancel(rejected)
                    let refused=try target.render(queue){encoder in
                        do{try b.encode(encoder,prepared:reset.prepared,uniforms:u);throw H.Failure(message:"bound-only standalone draw accepted")}
                        catch ZxcAccessoryKitStore.Failure.incompatible {boundOnlyRefused+=1}
                    }
                    try H.check(refused==clear,"bound-only refusal wrote pixels")
                }
                frames+=1
            }
        }
        try H.check(frames==10 && stale==22 && differing>0 && finishChanged>0 && rimChanged>0 && boundOnlyRefused==4 && geometryReuses==12 && colorStaleRefused==12 && finishFrames==12 && stalePreparations==4,"visible change/stale coverage")
        print("ASHLEY_X34_ACTUAL_METAL_PASS device=\(device.name) compared=\(frames) JSWheelMatrices=40 mergedReferencePixelDifferences=0 AA=0 AB=0 staleWritten=0 aggregateVisibleDifference=\(differing) opaqueDraws=\(draws) retainedStockMaskBytes=0 mergedReferencePeakBuffers=\(refBytes) cacheMeshesA=\(a.cachedCount) cacheBytesA=\(a.cachedBytes) finishChanged=\(finishChanged) rimChanged=\(rimChanged) finishFrames=\(finishFrames) geometryReuses=\(geometryReuses) staleFinishFrames=\(colorStaleRefused) staleFinishPrepares=\(stalePreparations) extraGPUUploadBytes=0 boundOnlyRefused=\(boundOnlyRefused) standalonePSOsBefore=1 after=0 scope=offscreen_player_not_city_or_iPhone")
    }
}
