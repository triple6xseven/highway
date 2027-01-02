import Foundation
import Metal
import simd

/// Immutable, stack-sized uniform values derived from the exact same
/// admitted v2 scene token. Optical geometry is child of the sprung body, so
/// its transform and optical cues are identical to the shell's.
struct ZxcLiveVehiclePlan {
    let body: ZxcMaterialUniforms
    let wheels: ZxcMaterialUniforms
    struct FrontWheelUniforms {
        let left,right: ZxcMaterialUniforms
    }
    let steeredFront: FrontWheelUniforms?
    var optics: ZxcMaterialUniforms { body }
}

/// Inactive live-only vehicle capability. The original replay renderer and
/// ZxcMaterialMetal remain unchanged. Its private buffers cannot be used for
/// ranged draws; this owner therefore uses the SAME pinned resource decoder,
/// packed Swift/Metal structs and shader entry points, with one immutable
/// allocation of each buffer. Do not construct replay/static car resources
/// alongside this owner in the live mode.
@MainActor
final class ZxcLiveVehicleMetal {
    static let bodyIndices = 0..<45_948
    static let wheelIndices = 45_948..<56_796
    static let opticalIndices = 0..<4_392
    static let frontLeftIndices = 45_948..<48_660
    static let frontRightIndices = 48_660..<51_372
    static let rearIndices = 51_372..<56_796
    static let bodyOffset = 0
    static let wheelOffset = 45_948 * MemoryLayout<UInt32>.stride
    static let opticalOffset = 0
    // Exact packed static buffers: no additional instance meshes, copies,
    // target textures, or per-frame CPU geometry manipulation. Steered
    // fronts are separate matrix draws in the same authenticated buffers.
    static let bufferPayloadBytes =
        ZxcMaterialResource.opaqueVertexCount * MemoryLayout<ZxcOpaqueVertex>.stride +
        ZxcMaterialResource.opaqueIndexCount * MemoryLayout<UInt32>.stride +
        ZxcMaterialResource.opticalVertexCount * MemoryLayout<ZxcOpticVertex>.stride +
        ZxcMaterialResource.opticalIndexCount * MemoryLayout<UInt32>.stride

    // Contact footprint from the exact already validated live geometry;
    // no second static/fallback mesh or duplicate loader is needed.
    let presentation: NativeVehiclePresentation
    private weak var projection: GroundedFullSceneProjection?
    private enum Authority {
        case mountain(GroundedFullSceneProjection)
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case academy(NativeAcademyTouchBinding)
        #endif
    }
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private weak var academyBinding:NativeAcademyTouchBinding?
    #endif
    private let opaquePipeline: MTLRenderPipelineState
    private let opticalPipeline: MTLRenderPipelineState
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private let attackGhostOpaque,attackGhostOptical:MTLRenderPipelineState?
    #endif
    private let opaqueDepth: MTLDepthStencilState
    private let opticalDepth: MTLDepthStencilState
    private let bodyAndWheelVertices: MTLBuffer
    private let bodyAndWheelIndices: MTLBuffer
    private let opticalVertices: MTLBuffer
    private let opticsIndices: MTLBuffer
    private let paint: SIMD4<Float>
    private let rim: SIMD4<Float>

    convenience init(projection:GroundedFullSceneProjection,asset:SliceAsset,
         baseURL:URL,sidecarURL:URL,device:MTLDevice,library:MTLLibrary,
         colorPixelFormat:MTLPixelFormat,depthPixelFormat:MTLPixelFormat,sampleCount:Int)throws {
        try self.init(authority:.mountain(projection),asset:asset,baseURL:baseURL,sidecarURL:sidecarURL,device:device,library:library,colorPixelFormat:colorPixelFormat,depthPixelFormat:depthPixelFormat,sampleCount:sampleCount)
    }
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    convenience init(academyBinding:NativeAcademyTouchBinding,asset:SliceAsset,
         baseURL:URL,sidecarURL:URL,device:MTLDevice,library:MTLLibrary,
         colorPixelFormat:MTLPixelFormat,depthPixelFormat:MTLPixelFormat,sampleCount:Int)throws {
        try self.init(authority:.academy(academyBinding),asset:asset,baseURL:baseURL,sidecarURL:sidecarURL,device:device,library:library,colorPixelFormat:colorPixelFormat,depthPixelFormat:depthPixelFormat,sampleCount:sampleCount)
    }
    #endif
    private init(authority:Authority,asset:SliceAsset,baseURL:URL,sidecarURL:URL,device:MTLDevice,library:MTLLibrary,
         colorPixelFormat:MTLPixelFormat,depthPixelFormat:MTLPixelFormat,sampleCount:Int)throws {
        let projection:GroundedFullSceneProjection?
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        let academy:NativeAcademyTouchBinding?
        #endif
        switch authority {
        case .mountain(let p):
            projection=p
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            academy=nil
            #endif
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .academy(let b):
            guard b.snapshot.player.ground.vehicleID==31,b.snapshot.player.ground.handling=="sport",b.snapshot.phase == .paused,b.frameLease==nil else{throw ZxcMaterialError.incompatible("Academy live owner")}
            projection=nil;academy=b
        #endif
        }
        // The v2 projection itself is already restricted to the verified
        // stock ZXC Sport owner. The vehicle resources must carry the same
        // source identity, not merely have matching dimensions/counts.
        guard asset.vehicle.id == ZxcMaterialResource.vehicleID,
              asset.vehicle.name == "ZXC mobile",
              asset.sourceRevision == ZxcMaterialResource.sourceRevision,
              Self.bodyIndices == GroundedSceneProjection.bodyIndices,
              Self.wheelIndices == GroundedSceneProjection.wheelIndices,
              Self.bodyIndices.upperBound == Self.wheelIndices.lowerBound,
              Self.wheelIndices.upperBound == ZxcMaterialResource.opaqueIndexCount,
              Self.opticalIndices.upperBound == ZxcMaterialResource.opticalIndexCount,
              MemoryLayout<ZxcOpaqueVertex>.stride == 48,
              MemoryLayout<ZxcOpticVertex>.stride == 48,
              MemoryLayout<ZxcMaterialUniforms>.stride == 176,
              colorPixelFormat == .bgra8Unorm_srgb, depthPixelFormat == .depth32Float,
              [1, 2, 4].contains(sampleCount), device.supportsTextureSampleCount(sampleCount) else {
            throw ZxcMaterialError.incompatible("live ZXC layout/identity/format/sample")
        }
        let mesh = try ZxcMaterialResource.load(baseURL: baseURL, sidecarURL: sidecarURL,
                                                revision: asset.sourceRevision, vehicleID: asset.vehicle.id)
        var low = SIMD3<Float>(repeating: .infinity), high = SIMD3<Float>(repeating: -.infinity)
        func include(_ position: SIMD4<Float>) {
            low = SIMD3(Swift.min(low.x, position.x), Swift.min(low.y, position.y), Swift.min(low.z, position.z))
            high = SIMD3(Swift.max(high.x, position.x), Swift.max(high.y, position.y), Swift.max(high.z, position.z))
        }
        for vertex in mesh.opaqueVertices { include(vertex.position) }
        for vertex in mesh.opticalVertices { include(vertex.position) }
        presentation = try NativeVehiclePresentation(minimum: low, maximum: high, resource: .zxcMobile)
        self.projection = projection
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        self.academyBinding=academy
        #endif

        // Reuse the exact material entry points and depth/blending contract
        // of the existing replay-qualified material owner. No new shader,
        // fake windows/materials or second vehicle owner is introduced.
        func pipeline(_ vertex: String, _ fragment: String, optical: Bool,source:MTLLibrary) throws -> MTLRenderPipelineState {
            guard let vs = source.makeFunction(name: vertex), let fs = source.makeFunction(name: fragment) else {
                throw ZxcMaterialError.pipeline("live material shader functions")
            }
            let d = MTLRenderPipelineDescriptor()
            d.label = optical ? "Live ZXC actual panes and covers" : "Live ZXC actual body/wheel material"
            d.vertexFunction = vs; d.fragmentFunction = fs
            d.rasterSampleCount = sampleCount
            d.depthAttachmentPixelFormat = depthPixelFormat
            d.colorAttachments[0].pixelFormat = colorPixelFormat
            d.colorAttachments[0].isBlendingEnabled = optical
            if optical {
                d.colorAttachments[0].rgbBlendOperation = .add
                d.colorAttachments[0].alphaBlendOperation = .add
                d.colorAttachments[0].sourceRGBBlendFactor = .one
                d.colorAttachments[0].destinationRGBBlendFactor = .oneMinusSourceAlpha
                d.colorAttachments[0].sourceAlphaBlendFactor = .one
                d.colorAttachments[0].destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            return try device.makeRenderPipelineState(descriptor: d)
        }
        opaquePipeline = try pipeline("zxcMaterialOpaqueVertex", "zxcMaterialOpaqueFragment", optical: false,source:library)
        opticalPipeline = try pipeline("zxcMaterialOpticalVertex", "zxcMaterialOpticalFragment", optical: true,source:library)
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if projection?.allowsAttackGhost == true,let url=Bundle.main.url(forResource:"DownhillGhost",withExtension:"metallib"),
           let ghostLibrary=try? device.makeLibrary(URL:url) {
            attackGhostOpaque=try? pipeline("zxcTrialGhostOpaqueVertex","zxcTrialGhostOpaqueFragment",optical:false,source:ghostLibrary)
            attackGhostOptical=try? pipeline("zxcTrialGhostOpticalVertex","zxcTrialGhostOpticalFragment",optical:true,source:ghostLibrary)
        }else{attackGhostOpaque=nil;attackGhostOptical=nil}
        #endif
        let body = MTLDepthStencilDescriptor()
        body.depthCompareFunction = .less; body.isDepthWriteEnabled = true
        body.label = "Live ZXC opaque"
        let panes = MTLDepthStencilDescriptor()
        panes.depthCompareFunction = .lessEqual; panes.isDepthWriteEnabled = false
        panes.label = "Live ZXC transparent"
        guard let a = device.makeDepthStencilState(descriptor: body),
              let b = device.makeDepthStencilState(descriptor: panes) else {
            throw ZxcMaterialError.pipeline("live material depth")
        }
        opaqueDepth = a; opticalDepth = b

        func buffer<T>(_ items: [T], _ label: String) throws -> MTLBuffer {
            guard let result = items.withUnsafeBufferPointer({ p -> MTLBuffer? in
                guard let start = p.baseAddress else { return nil }
                return device.makeBuffer(bytes: start, length: p.count * MemoryLayout<T>.stride, options: .storageModeShared)
            }) else { throw ZxcMaterialError.allocation(label) }
            result.label = label
            return result
        }
        bodyAndWheelVertices = try buffer(mesh.opaqueVertices, "Live ZXC shared shell and wheel vertices")
        bodyAndWheelIndices = try buffer(mesh.opaqueIndices, "Live ZXC opaque prefix indices")
        opticalVertices = try buffer(mesh.opticalVertices, "Live ZXC real optical attributes")
        opticsIndices = try buffer(mesh.opticalIndices, "Live ZXC pane and cover indices")
        paint = SIMD4(mesh.paintLinear.x, mesh.paintLinear.y, mesh.paintLinear.z, 1)
        rim = SIMD4(mesh.rimLinear.x, mesh.rimLinear.y, mesh.rimLinear.z, 1)
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        projection?.setGhostRenderingAvailable(attackGhostOpaque != nil && attackGhostOptical != nil)
        #endif
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if academy != nil {
            guard mesh.opaqueVertices.count == ZxcNativeContactSupport.bodyCount + ZxcNativeContactSupport.wheelCount,
                  mesh.opticalVertices.count == ZxcNativeContactSupport.opticsCount,
                  PassAssistData.profiles[31].lock == ZxcNativeWheelRack.sourceLock,
                  Self.frontLeftIndices.count==ZxcNativeWheelRack.indicesPerWheel,
                  Self.frontRightIndices.count==ZxcNativeWheelRack.indicesPerWheel,
                  Self.rearIndices.count==2*ZxcNativeWheelRack.indicesPerWheel,
                  Self.frontLeftIndices.lowerBound==Self.wheelIndices.lowerBound,
                  Self.frontLeftIndices.upperBound==Self.frontRightIndices.lowerBound,
                  Self.frontRightIndices.upperBound==Self.rearIndices.lowerBound,
                  Self.rearIndices.upperBound==Self.wheelIndices.upperBound else{throw ZxcMaterialError.incompatible("Academy source wheel layout")}
        }
        #endif
        if let projection,projection.requiresContactSupport {
            guard PassSuspensionData.profiles[asset.vehicle.id].cgHeight == ZxcNativeContactSupport.cgHeight,
                  mesh.opaqueVertices.count == ZxcNativeContactSupport.bodyCount + ZxcNativeContactSupport.wheelCount,
                  mesh.opticalVertices.count == ZxcNativeContactSupport.opticsCount,
                  !projection.requiresSteeredWheels || (
                      PassAssistData.profiles[asset.vehicle.id].lock == ZxcNativeWheelRack.sourceLock &&
                      Self.frontLeftIndices.count == ZxcNativeWheelRack.indicesPerWheel &&
                      Self.frontRightIndices.count == ZxcNativeWheelRack.indicesPerWheel &&
                      Self.rearIndices.count == 2*ZxcNativeWheelRack.indicesPerWheel &&
                      Self.frontLeftIndices.lowerBound == Self.wheelIndices.lowerBound &&
                      Self.frontLeftIndices.upperBound == Self.frontRightIndices.lowerBound &&
                      Self.frontRightIndices.upperBound == Self.rearIndices.lowerBound &&
                      Self.rearIndices.upperBound == Self.wheelIndices.upperBound) else {
                throw ZxcMaterialError.incompatible("contact support geometry identity")
            }
            func xyz(_ p:SIMD4<Float>)->SIMD3<Float> {SIMD3(p.x,p.y,p.z)}
            let body=mesh.opaqueVertices.prefix(ZxcNativeContactSupport.bodyCount).map{xyz($0.position)}
            let wheels=mesh.opaqueVertices.dropFirst(ZxcNativeContactSupport.bodyCount).map{xyz($0.position)}
            let optics=mesh.opticalVertices.map{xyz($0.position)}
            // No second decoder, duplicate render buffers, re-upload, or
            // per-frame geometry walk. All maps use the exact positions
            // that were just admitted into the actual material buffers.
            try projection.installContactSupport(ZxcNativeContactSupport(body:body,optics:optics,wheels:wheels,steeredWheels:projection.requiresSteeredWheels))
        }
    }

    /// Read-only preparation useful for acceptance witnesses. Requires a
    /// valid currently scoped v2 token from this exact projection. A plan
    /// cannot encode independently: draw methods accept only live tokens.
    func plan(_ frame: GroundedFullSceneFrame) throws -> ZxcLiveVehiclePlan {
        guard let projection else { throw GroundedFullSceneError.staleFrame }
        try projection.validateForEncoding(frame)
        let pose=frame.pose
        return try planLive(camera:pose.camera,chassis:pose.chassisModel,sprung:pose.sprungModel,brake:pose.braking,rack:frame.wheelRack)
    }

    private func planLive(camera:NativeRendererMath.Camera,chassis:simd_float4x4,sprung:simd_float4x4,brake:Float,rack:ZxcNativeWheelRack?)throws->ZxcLiveVehiclePlan{
        func finite(_ v: SIMD4<Float>) -> Bool {
            v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite
        }
        func finiteMatrix(_ m: simd_float4x4) -> Bool {
            finite(m.columns.0) && finite(m.columns.1) && finite(m.columns.2) && finite(m.columns.3)
        }
        let eyeBrake = SIMD4(camera.eye.x, camera.eye.y, camera.eye.z, brake)
        guard finite(eyeBrake), (0...1).contains(brake),
              finiteMatrix(camera.viewProjection),
              finiteMatrix(chassis), finiteMatrix(sprung) else {
            throw GroundedSceneProjectionError.invalidCommittedPose
        }
        // No new input read and no independent filter/step. The real source
        // brake finish-tag shader consumes exactly the committed filtered
        // pedal. Wheel material tags ignore that component, as before.
        let body = ZxcMaterialUniforms(viewProjection: camera.viewProjection, model: sprung,
                                      eyeBrake: eyeBrake, paint: paint, rim: rim)
        let wheels = ZxcMaterialUniforms(viewProjection: camera.viewProjection, model: chassis,
                                        eyeBrake: eyeBrake, paint: paint, rim: rim)
        let steered: ZxcLiveVehiclePlan.FrontWheelUniforms?
        if let rack, rack.angle != 0 {
            func matrix(_ t:ZxcNativeWheelTransform)->simd_float4x4 {
                func f(_ v:SIMD3<Double>,_ w:Float)->SIMD4<Float> {SIMD4(Float(v.x),Float(v.y),Float(v.z),w)}
                return chassis * simd_float4x4(columns:(f(t.axes.right,0),f(t.axes.up,0),f(t.axes.back,0),f(t.translation,1)))
            }
            func uniform(_ t:ZxcNativeWheelTransform)->ZxcMaterialUniforms {
                .init(viewProjection:camera.viewProjection,model:matrix(t),eyeBrake:eyeBrake,paint:paint,rim:rim)
            }
            steered = .init(left:uniform(rack.left),right:uniform(rack.right))
        } else {
            // Preserve original exact neutral draw and shader input.
            steered=nil
        }
        return .init(body:body,wheels:wheels,steeredFront:steered)
    }

    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private func academyPlan(domain:NativeAcademyRenderDomain,packet:NativeAcademyRenderDomain.Packet,camera:SwitchbackSceneMetal.CameraView)throws->ZxcLiveVehiclePlan {
        guard let academyBinding,academyBinding.ownsRenderDomain(domain),packet.player.vehicleID==31,camera.tick==packet.tick else{throw SwitchbackSceneMetal.Failure.scope}
        try domain.validateForEncoding(packet)
        let models=SwitchbackSceneMetal.models(packet.player),rack=try ZxcNativeWheelRack(angle:packet.player.steer)
        return try planLive(camera:camera.camera,chassis:models.chassis,sprung:models.sprung,brake:Float(packet.player.brake),rack:rack)
    }
    func drawAcademyOpaque(_ encoder:MTLRenderCommandEncoder,domain:NativeAcademyRenderDomain,packet:NativeAcademyRenderDomain.Packet,camera:SwitchbackSceneMetal.CameraView)throws {
        opaque(encoder,try academyPlan(domain:domain,packet:packet,camera:camera))
    }
    func drawAcademyOptical(_ encoder:MTLRenderCommandEncoder,domain:NativeAcademyRenderDomain,packet:NativeAcademyRenderDomain.Packet,camera:SwitchbackSceneMetal.CameraView)throws {
        optical(encoder,try academyPlan(domain:domain,packet:packet,camera:camera))
    }
    #endif

    private func opaque(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan,pipeline:MTLRenderPipelineState?=nil) {
        e.setRenderPipelineState(pipeline ?? opaquePipeline); e.setDepthStencilState(opaqueDepth)
        e.setFrontFacing(.counterClockwise); e.setCullMode(.none)
        e.setVertexBuffer(bodyAndWheelVertices, offset: 0, index: 0)
        var body = plan.body
        e.setVertexBytes(&body, length: MemoryLayout<ZxcMaterialUniforms>.stride, index: 1)
        e.drawIndexedPrimitives(type: .triangle, indexCount: Self.bodyIndices.count, indexType: .uint32,
                                indexBuffer: bodyAndWheelIndices, indexBufferOffset: Self.bodyOffset)
        // The two steered front wheels have independent source Ackermann
        // matrices. The two neutral rears retain a single contiguous draw;
        // zero-rack and non-opt-in paths retain the original one wheel draw.
        // No new buffers, instance geometry, texture, shader or mesh upload.
        func wheel(_ range:Range<Int>,_ uniform:ZxcMaterialUniforms) {
            var u=uniform
            e.setVertexBytes(&u,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
            e.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint32,
                                    indexBuffer:bodyAndWheelIndices,indexBufferOffset:range.lowerBound*MemoryLayout<UInt32>.stride)
        }
        if let fronts=plan.steeredFront {
            wheel(Self.frontLeftIndices,fronts.left)
            wheel(Self.frontRightIndices,fronts.right)
            wheel(Self.rearIndices,plan.wheels)
        } else {
            wheel(Self.wheelIndices,plan.wheels)
        }
    }

    private func optical(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan,pipeline:MTLRenderPipelineState?=nil) {
        e.setRenderPipelineState(pipeline ?? opticalPipeline); e.setDepthStencilState(opticalDepth)
        e.setFrontFacing(.counterClockwise); e.setCullMode(.back)
        e.setVertexBuffer(opticalVertices, offset: 0, index: 0)
        var u = plan.optics
        e.setVertexBytes(&u, length: MemoryLayout<ZxcMaterialUniforms>.stride, index: 1)
        e.drawIndexedPrimitives(type: .triangle, indexCount: Self.opticalIndices.count, indexType: .uint32,
                                indexBuffer: opticsIndices, indexBufferOffset: Self.opticalOffset)
    }

    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private func ghostPlan(_ frame:GroundedFullSceneFrame)throws->ZxcLiveVehiclePlan?{
        guard let projection else{throw GroundedFullSceneError.staleFrame}
        try projection.validateForEncoding(frame)
        guard let ghost=frame.ghost,attackGhostOpaque != nil,attackGhostOptical != nil else{return nil}
        func finite(_ m:simd_float4x4)->Bool{
            [m.columns.0,m.columns.1,m.columns.2,m.columns.3].allSatisfy{v in (0..<4).allSatisfy{v[$0].isFinite}}
        }
        guard finite(ghost.chassis),finite(ghost.sprung),(0...1).contains(ghost.braking),
            ghost.coverageAndHeight.x>0,ghost.coverageAndHeight.x<=1,ghost.coverageAndHeight.y.isFinite,ghost.coverageAndHeight.y>0 else{return nil}
        let camera=frame.pose.camera,eye=SIMD4(camera.eye.x,camera.eye.y,camera.eye.z,ghost.braking)
        func uniform(_ model:simd_float4x4)->ZxcMaterialUniforms{.init(viewProjection:camera.viewProjection,model:model,eyeBrake:eye,paint:paint,rim:rim)}
        var steered:ZxcLiveVehiclePlan.FrontWheelUniforms?
        if let rack=ghost.rack,rack.angle != 0{
            func matrix(_ t:ZxcNativeWheelTransform)->simd_float4x4{
                func f(_ v:SIMD3<Double>,_ w:Float)->SIMD4<Float>{SIMD4(Float(v.x),Float(v.y),Float(v.z),w)}
                return ghost.chassis * simd_float4x4(columns:(f(t.axes.right,0),f(t.axes.up,0),f(t.axes.back,0),f(t.translation,1)))
            }
            steered = .init(left:uniform(matrix(rack.left)),right:uniform(matrix(rack.right)))
        }
        return .init(body:uniform(ghost.sprung),wheels:uniform(ghost.chassis),steeredFront:steered)
    }
    func drawGhostOpaque(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame)throws{
        guard let plan=try ghostPlan(frame),let g=frame.ghost,let pipeline=attackGhostOpaque else{return}
        var coverage=g.coverageAndHeight
        encoder.setFragmentBytes(&coverage,length:MemoryLayout<SIMD2<Float>>.stride,index:2)
        opaque(encoder,plan,pipeline:pipeline)
    }
    func drawGhostOptical(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame)throws{
        guard let plan=try ghostPlan(frame),let g=frame.ghost,let pipeline=attackGhostOptical else{return}
        var coverage=g.coverageAndHeight
        encoder.setFragmentBytes(&coverage,length:MemoryLayout<SIMD2<Float>>.stride,index:2)
        optical(encoder,plan,pipeline:pipeline)
    }
    #endif
    // Call within the actual admitted v2 withFrame callback. Each public
    // draw validates the token before changing any encoder state.
    func drawOpaque(_ encoder: MTLRenderCommandEncoder, frame: GroundedFullSceneFrame) throws {
        opaque(encoder, try plan(frame))
    }
    // Draw after ALL scene/vehicle opaque depth. The dark opaque fallback
    // windows must never be submitted under this real optical pass.
    func drawOptical(_ encoder: MTLRenderCommandEncoder, frame: GroundedFullSceneFrame) throws {
        optical(encoder, try plan(frame))
    }

    // Convenience for a scene whose car is the last opaque draw. No command
    // buffer, wait, allocation, time or owner mutation. Leaves optical state
    // on the encoder, like the existing replay material owner.
    func draw(_ encoder: MTLRenderCommandEncoder, frame: GroundedFullSceneFrame) throws {
        let p = try plan(frame)
        opaque(encoder, p)
        optical(encoder, p)
    }
}
