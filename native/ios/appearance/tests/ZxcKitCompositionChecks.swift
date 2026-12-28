import Foundation
import Metal
import simd

/// Acceptance-only scene compositor: never becomes another production car
/// owner. Real stock body/wheel index buffers and actual optical reference;
/// the production integrator will reuse its existing scoped renderer.
@MainActor
enum ZxcKitCompositionChecks {
    typealias H=ZxcAccessoryMetalChecks
    private struct BaseOpaque {
        let vertices,indices,withoutWing:MTLBuffer
        let pipeline:MTLRenderPipelineState
        let depth:MTLDepthStencilState
        init(_ device:MTLDevice,_ lib:MTLLibrary,_ base:ZxcMaterialMesh)throws {
            func buffer<T>(_ items:[T])throws->MTLBuffer {
                guard let b=items.withUnsafeBufferPointer({ p -> MTLBuffer? in
                    guard let s=p.baseAddress else{return nil}
                    return device.makeBuffer(bytes:s,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)
                })else{throw H.Failure(message:"stock buffer")}
                return b
            }
            vertices=try buffer(base.opaqueVertices)
            indices=try buffer(base.opaqueIndices)
            withoutWing=try buffer(ZxcBodyPresentation.winglessBodyIndices(base))
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=lib.makeFunction(name:"zxcMaterialOpaqueVertex")
            p.fragmentFunction=lib.makeFunction(name:"zxcMaterialOpaqueFragment")
            p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            p.depthAttachmentPixelFormat = .depth32Float
            pipeline=try device.makeRenderPipelineState(descriptor:p)
            let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .less;d.isDepthWriteEnabled=true
            guard let s=device.makeDepthStencilState(descriptor:d)else{throw H.Failure(message:"stock depth")}
            depth=s
        }
        func encode(_ e:MTLRenderCommandEncoder,kit:ZxcAccessoryKitStore.Prepared,
                    body:ZxcMaterialUniforms,chassis:ZxcMaterialUniforms,rack:ZxcNativeWheelRack?)throws->Int {
            // Derive all possible wheel transforms before submitting draws.
            let widened=try ZxcBodyPresentation.widenedWheelUniforms(stance:kit.wheelStanceMetres,rack:rack,chassis:chassis)
            e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth)
            e.setFrontFacing(.counterClockwise);e.setCullMode(.none)
            e.setVertexBuffer(vertices,offset:0,index:0)
            var draws=0
            func draw(_ indexBuffer:MTLBuffer,_ range:Range<Int>,_ uniform:ZxcMaterialUniforms){
                var u=uniform
                e.setVertexBytes(&u,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
                e.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint32,
                    indexBuffer:indexBuffer,indexBufferOffset:range.lowerBound*MemoryLayout<UInt32>.stride)
                draws+=1
            }
            draw(kit.suppressFactoryWing ? withoutWing:indices,0..<(kit.suppressFactoryWing ? 45_600:45_948),body)
            if let widened {
                draw(indices,45_948..<48_660,widened.frontLeft)
                draw(indices,48_660..<51_372,widened.frontRight)
                draw(indices,51_372..<54_084,widened.rearLeft)
                draw(indices,54_084..<56_796,widened.rearRight)
            } else if let rack,rack.angle != 0 {
                // Existing stock rack, not the wider cosmetic formula.
                func transform(_ t:ZxcNativeWheelTransform)->ZxcMaterialUniforms {
                    func f(_ p:SIMD3<Double>,_ w:Float)->SIMD4<Float>{SIMD4(Float(p.x),Float(p.y),Float(p.z),w)}
                    var u=chassis
                    u.model=chassis.model*simd_float4x4(columns:(f(t.axes.right,0),f(t.axes.up,0),f(t.axes.back,0),f(t.translation,1)))
                    return u
                }
                draw(indices,45_948..<48_660,transform(rack.left))
                draw(indices,48_660..<51_372,transform(rack.right))
                draw(indices,51_372..<56_796,chassis)
            } else {draw(indices,45_948..<56_796,chassis)}
            return draws
        }
    }

    private static func descriptor(_ kit:NativeBodyKitCode)throws->NativeBodyAppearanceDescriptor {
        try .init(vehicleID:31,equipped:kit)
    }

    static func verify(root:URL,device:MTLDevice,lib:MTLLibrary,queue:MTLCommandQueue,
                       base:ZxcMaterialMesh,reference:ZxcMaterialMetal)throws {
        func store(_ version:String)throws->ZxcAccessoryKitStore {
            let folder=root.appendingPathComponent(version)
            return try ZxcAccessoryKitStore(manifest:Data(contentsOf:folder.appendingPathComponent("catalog.json")),
                root:folder,device:device,library:lib,color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1)
        }
        let a=try store("a"),b=try store("b")
        let stockCode=NativeBodyKitCode.stock
        let stock=try a.prepare(descriptor(stockCode),projectedPixels:1000)
        try H.check(stock.accessoryIDs.isEmpty && !stock.suppressFactoryWing && stock.wheelStanceMetres==0 && a.cachedCount==0,
                    "stock cache no-op")
        let slots=["front","skirts","arches","rear","wing"]
        let stance=[0.0,0.028,0.067,0.073,0.067]
        var kits=0,selections=0
        for f in 0...5 {for s in 0...4 {for arch in 0...4 {for r in 0...5 {for w in 0...5 {
            let values=[f,s,arch,r,w]
            let kit=NativeBodySlot.allCases.reduce(stockCode){$0.fitting(values[$1.rawValue],at:$1)}
            let expected=values.enumerated().compactMap{ i,v -> String? in
                v==0 || (i==4 && v==1) ? nil : "vehicle.zxc-mobile.\(slots[i]).part-\(v)"
            }
            let pa=try a.prepare(descriptor(kit),projectedPixels:1000),pb=try b.prepare(descriptor(kit),projectedPixels:1)
            try H.check(pa.accessoryIDs==expected && pb.accessoryIDs==expected &&
                pa.suppressFactoryWing==(w != 0) && pb.suppressFactoryWing==pa.suppressFactoryWing &&
                pa.wheelStanceMetres==stance[arch] && pb.wheelStanceMetres==pa.wheelStanceMetres,"all kit selections")
            kits+=1;selections+=expected.count
        }}}}}
        try H.check(kits==5400 && a.cachedCount==22 && b.cachedCount==22 &&
            a.cachedBytes==432324 && b.cachedBytes==432324,"bounded cache counts/bytes")
        let signature=stockCode.signatureKit(),wingNone=stockCode.fitting(1,at:.wing)
        let wide=stockCode.fitting(3,at:.arches)
        let sa=try a.prepare(descriptor(signature),projectedPixels:1000),sb=try b.prepare(descriptor(signature),projectedPixels:1000)
        let wn=try a.prepare(descriptor(wingNone),projectedPixels:1000)
        let wa=try a.prepare(descriptor(wide),projectedPixels:1000)
        let restore=try a.prepare(descriptor(stockCode),projectedPixels:1000)
        try H.check(a.cachedBytes==432324 && wn.accessoryIDs.isEmpty && wn.suppressFactoryWing,
            "no reupload and explicit Wing None")

        // Post-admission tamper on the last selected part after an earlier
        // part could upload. Transaction must commit no cache additions.
        let fresh=try store("a")
        let badURL=root.appendingPathComponent("a/vehicles/zxc-mobile/rear/part-5.native.bin")
        let original=try Data(contentsOf:badURL)
        var corrupted=original;corrupted[0]^=1
        let two=stockCode.fitting(4,at:.front).fitting(5,at:.rear)
        do {
            try corrupted.write(to:badURL)
            defer {try? original.write(to:badURL)}
            do {
                _=try fresh.prepare(descriptor(two),projectedPixels:1000)
                throw H.Failure(message:"tampered last part accepted")
            }catch ZxcAccessoryNativePack.Failure.integrity {}
            try H.check(fresh.cachedCount==0 && fresh.cachedBytes==0,"partial cache commit")
        }
        _=try fresh.prepare(descriptor(two),projectedPixels:1000)
        try H.check(fresh.cachedCount==2,"failed preparation cannot retry")
        let ref=try H.Target(device),split=try BaseOpaque(device,lib,base)
        var wingPixels=0,stancePixels=0,signaturePixels=0
        for pose in 0...1 {
            let chassis=H.frame(center:SIMD3(0,0.65,0),radius:2.55,pose:pose,paint:base.paintLinear,rim:base.rimLinear)
            var body=chassis
            if pose != 0 {
                var spring=matrix_identity_float4x4; spring.columns.3.y = -0.035
                body.model=chassis.model*spring
            }
            let rack=try ZxcNativeWheelRack(angle:pose==0 ? 0:0.41)
            let eye=H.xyz(body.eyeBrake),f=ZxcMaterialFrame(viewProjection:body.viewProjection,model:body.model,eye:eye)
            func render(_ store:ZxcAccessoryKitStore,_ kit:ZxcAccessoryKitStore.Prepared,_ expectedBaseDraws:Int)throws->Data {
                try ref.render(queue){e in
                    try store.validate(kit,uniforms:body,encoder:e)
                    let draws=try split.encode(e,kit:kit,body:body,chassis:chassis,rack:rack)
                    try H.check(draws==expectedBaseDraws,"base draw grouping")
                    try store.encode(e,prepared:kit,uniforms:body)
                    try H.check(reference.encodeOptical(e,frame:f),"actual stock optics")
                }
            }
            let initial=try render(a,stock,pose==0 ? 2:4)
            let unchanged=try render(a,restore,pose==0 ? 2:4)
            try H.check(initial==unchanged,"Stock restore pixels")
            if pose==0 {
                let production=try ref.render(queue){e in try H.check(reference.encode(e,frame:f),"existing stock reference")}
                try H.check(initial==production,"neutral split stock differs from original")
            }
            let none=try render(a,wn,pose==0 ? 2:4),widened=try render(a,wa,5)
            let fitted=try render(a,sa,5),again=try render(a,sa,5),revision=try render(b,sb,5)
            try H.check(fitted==again && fitted==revision,"actual full kit A/A A/B")
            wingPixels+=H.changed(initial,none);stancePixels+=H.changed(initial,widened);signaturePixels+=H.changed(initial,fitted)
            let restoredAgain=try render(a,stock,pose==0 ? 2:4)
            try H.check(initial==restoredAgain,"stock changed after equipped draws")
        }
        let frame=H.frame(center:SIMD3(0,0.65,0),radius:2.55,pose:0,paint:base.paintLinear,rim:base.rimLinear)
        let clear=try ref.render(queue){_ in}
        let foreign=try ref.render(queue){e in
            do {try a.encode(e,prepared:sb,uniforms:frame);throw H.Failure(message:"foreign kit rendered")}
            catch ZxcAccessoryKitStore.Failure.foreignKit {}
        }
        try H.check(clear==foreign,"foreign kit produced pixels")
        try H.check(wingPixels>0 && stancePixels>0 && signaturePixels>0,"visible fitted change")
        try ZxcKitSelectionChecks.verify(root:root,device:device,lib:lib,queue:queue,base:base,a:a,b:b)
        print("NATIVE_ZXC_KIT_COMPOSITION_PASS kits=\(kits) revisions=2 selections=\(selections) perRevisionCacheBytes=\(a.cachedBytes) wingPixels=\(wingPixels) widenedPixels=\(stancePixels) fittedPixels=\(signaturePixels) exactAAAB=0 partialCommit=0 foreignDraw=0")
    }
}
