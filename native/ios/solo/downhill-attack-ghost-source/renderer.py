# Render the qualified immutable ghost within the existing exact r6 frame
# token. No extra scene, command buffer, camera, contact participant or shadow.
n='ZxcSportTouchBinding'
edit(n,'    private var attackGhost:NativeDownhillGhostTrace?','''    private var attackGhost:NativeDownhillGhostTrace?
    private(set) var ghostRenderingAvailable=false
    func setGhostRenderingAvailable(_ available:Bool){ghostRenderingAvailable=available;if !available{clearAttackGhost()}}''')
edit(n,'        guard attachment == .attached,eligible,state.phase == .paused,!state.ride.history.started,state.ride.history.ticks==0,','        guard ghostRenderingAvailable,attachment == .attached,eligible,state.phase == .paused,!state.ride.history.started,state.ride.history.ticks==0,')
n='CanyonModeStageController'
edit(n,'        current.ghostAttempted=true\n        guard let store=localRecordStore','''        current.ghostAttempted=true
        guard binding.ghostRenderingAvailable else{current.ghostStatus="Solo · ghost renderer unavailable";return}
        guard let store=localRecordStore''')
n='GroundedFullSceneProjection'
edit(n,'struct GroundedFullSceneFrame {','''#if HIGHWAY_NATIVE_ATTACK_GHOST
struct GroundedTrialGhostFrame {
    let chassis,sprung:simd_float4x4
    let rack:ZxcNativeWheelRack?
    let braking:Float
    let coverageAndHeight:SIMD2<Float>
}
#endif
struct GroundedFullSceneFrame {
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    fileprivate(set) var ghost:GroundedTrialGhostFrame?
    #endif''')
edit(n,'    func validateForEncoding(_ frame: GroundedFullSceneFrame) throws {','''    #if HIGHWAY_NATIVE_ATTACK_GHOST
    var allowsAttackGhost:Bool {binding?.trial?.objective == .attack}
    func setGhostRenderingAvailable(_ available:Bool){binding?.setGhostRenderingAvailable(available)}
    #endif
    func validateForEncoding(_ frame: GroundedFullSceneFrame) throws {''')
edit(n,'        let frame=GroundedFullSceneFrame(pose:pose,environment:environment,wheelRack:wheelRack,projectionID:projectionID,generation:generation)','''        var frame=GroundedFullSceneFrame(pose:pose,environment:environment,wheelRack:wheelRack,projectionID:projectionID,generation:generation)
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        // Exact current player origin, including the periodic seam: never
        // center the ghost using its own lap or create a ghost camera.
        if let ghost=binding.ghostSample(for:state) {
            let coverage=NativeAttackGhostVisibility.coverage(playerStation:p.s,playerLateral:p.lateral,playerAir:p.airY,
                ghostStation:ghost.station,ghostLateral:ghost.lateral,ghostAir:0,
                trafficEnd:298,facingBehind:false,alive:true,damageFlicker:false)
            if coverage>0 {
                let origin=SIMD3(p.x,p.y,p.z)-renderWorld
                let world=ghost.position-origin
                let position=SIMD3(Float(world.x),Float(world.y),Float(world.z))
                let axes=NativeRendererMath.vehicleAxes(yaw:Float(ghost.yaw),road:.init(heading:Float(ghost.roadHeading),grade:Float(ghost.roadGrade),bank:0))
                let model=NativeRendererMath.model(position:position,axes:axes)
                let sprung=GroundedSceneProjection.sprung(chassis:model,pitch:Float(ghost.pitch),roll:Float(ghost.roll),travel:Float(ghost.travel))
                frame.ghost = .init(chassis:model,sprung:sprung,rack:try? ZxcNativeWheelRack(angle:ghost.wheelRack),
                    braking:Float(ghost.brake),coverageAndHeight:SIMD2(Float(coverage),Float(drawableHeight)))
            }
        }
        #endif''')
n='ZxcLiveVehicleMetal'
edit(n,'    private let opticalPipeline: MTLRenderPipelineState','''    private let opticalPipeline: MTLRenderPipelineState
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private let attackGhostOpaque,attackGhostOptical:MTLRenderPipelineState?
    #endif''')
edit(n,'        func pipeline(_ vertex: String, _ fragment: String, optical: Bool) throws -> MTLRenderPipelineState {\n            guard let vs = library.makeFunction(name: vertex), let fs = library.makeFunction(name: fragment) else {','''        func pipeline(_ vertex: String, _ fragment: String, optical: Bool,source:MTLLibrary) throws -> MTLRenderPipelineState {
            guard let vs = source.makeFunction(name: vertex), let fs = source.makeFunction(name: fragment) else {''')
edit(n,'        opaquePipeline = try pipeline("zxcMaterialOpaqueVertex", "zxcMaterialOpaqueFragment", optical: false)\n        opticalPipeline = try pipeline("zxcMaterialOpticalVertex", "zxcMaterialOpticalFragment", optical: true)','''        opaquePipeline = try pipeline("zxcMaterialOpaqueVertex", "zxcMaterialOpaqueFragment", optical: false,source:library)
        opticalPipeline = try pipeline("zxcMaterialOpticalVertex", "zxcMaterialOpticalFragment", optical: true,source:library)
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if projection.allowsAttackGhost,let url=Bundle.main.url(forResource:"DownhillGhost",withExtension:"metallib"),
           let ghostLibrary=try? device.makeLibrary(URL:url) {
            attackGhostOpaque=try? pipeline("zxcTrialGhostOpaqueVertex","zxcTrialGhostOpaqueFragment",optical:false,source:ghostLibrary)
            attackGhostOptical=try? pipeline("zxcTrialGhostOpticalVertex","zxcTrialGhostOpticalFragment",optical:true,source:ghostLibrary)
        }else{attackGhostOpaque=nil;attackGhostOptical=nil}
        #endif''')
# Call after ALL stored properties have initialized, in actual successful resource setup.
edit(n,'        if projection.requiresContactSupport {','''        #if HIGHWAY_NATIVE_ATTACK_GHOST
        projection.setGhostRenderingAvailable(attackGhostOpaque != nil && attackGhostOptical != nil)
        #endif
        if projection.requiresContactSupport {''')
edit(n,'    private func opaque(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan) {\n        e.setRenderPipelineState(opaquePipeline);','''    private func opaque(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan,pipeline:MTLRenderPipelineState?=nil) {
        e.setRenderPipelineState(pipeline ?? opaquePipeline);''')
edit(n,'    private func optical(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan) {\n        e.setRenderPipelineState(opticalPipeline);','''    private func optical(_ e: MTLRenderCommandEncoder, _ plan: ZxcLiveVehiclePlan,pipeline:MTLRenderPipelineState?=nil) {
        e.setRenderPipelineState(pipeline ?? opticalPipeline);''')
edit(n,'    // Call within the actual admitted v2 withFrame callback. Each public','''    #if HIGHWAY_NATIVE_ATTACK_GHOST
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
    // Call within the actual admitted v2 withFrame callback. Each public''')
n='NativeRenderer'
for route in ('Saffron','Foxfire','Pearl','Violet'):
 edit(n,f'                    try live.vehicle.drawOpaque(encoder,frame:frame)\n                    try live.projection.draw{route}(encoder,frame:frame,haloOnly:true)\n                    try live.vehicle.drawOptical(encoder,frame:frame)',f'''                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.draw{route}(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)''')
edit(n,'                try live.vehicle.draw(encoder, frame: frame)','''                #if HIGHWAY_NATIVE_ATTACK_GHOST
                if frame.ghost != nil {
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    try live.vehicle.drawOptical(encoder,frame:frame)
                }else{try live.vehicle.draw(encoder,frame:frame)}
                #else
                try live.vehicle.draw(encoder, frame: frame)
                #endif''')
