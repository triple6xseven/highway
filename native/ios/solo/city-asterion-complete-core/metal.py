"""Small additions to existing owners. Legacy APIs remain source-compatible."""
def sky(s,edit):
 s=edit(s,'''        let p=prepared.packet
        e.setRenderPipelineState''','''        return try draw(prepared.packet,encoder:e,current:{current()})
    }
    func validateAsterion(_ p:CityAsterionCorePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        guard current() else{throw CityAdvancedSkyError.stale}
        try requireUploadReady()
        try target(color:color,depth:depth,width:p.sky.width,height:p.sky.height)
    }
    func encodeAsterion(_ p:CityAsterionCorePacket,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->Int {
        try validateAsterion(p,color:color,depth:depth,current:{current()})
        guard e.device===device else{throw CityAdvancedSkyError.incompatibleTarget}
        return try draw(p.sky,encoder:e,current:{current()})
    }
    private func draw(_ p:CityAdvancedSkyPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool)throws->Int {
        e.setRenderPipelineState''')
 return s

def palms(s,edit):
 s=edit(s,'''        let p=prepared.packet,c=p.metalClip
        // Shared opaque encoder''','''        return try draw(prepared.packet,encoder:e,current:{current()})
    }
    func validateAsterion(_ p:CityAsterionCorePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        guard current() else{throw CityAdvancedPalmError.stale}
        try target(color:color,depth:depth,width:p.palms.width,height:p.palms.height)
    }
    func encodeAsterion(_ p:CityAsterionCorePacket,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->NativePalmDrawReceipt {
        try validateAsterion(p,color:color,depth:depth,current:{current()})
        guard e.device===device else{throw CityAdvancedPalmError.incompatibleTarget}
        return try draw(p.palms,encoder:e,current:{current()})
    }
    private func draw(_ p:CityAdvancedPalmPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool)throws->NativePalmDrawReceipt {
        let c=p.metalClip
        // Shared opaque encoder''')
 return s

def player(s,edit):
 s=edit(s,'    private var advancedBusy=false,advancedPhase=0','''    private var advancedBusy=false,advancedPhase=0
    private var asterionOwned=false
    private var asterionTicket:UUID?,asterionPhase=0,asterionEncoder:ObjectIdentifier?
    private init(asterionDevice:MTLDevice,resources:GPU) {
        device=asterionDevice;gpu=resources;binding=nil;asterionOwned=true
    }''')
 s=edit(s,'    func isOwned(by expected:MTLDevice)->Bool {','''    /// Exact same original shader/mesh loader, exclusive expanded-scene
    /// owner, not a simultaneous legacy player or an invented asset.
    static func makeAsterion(device:MTLDevice,library:MTLLibrary,baseURL:URL,sidecarURL:URL)throws->NativeCityVehicleDraw {
        .init(asterionDevice:device,resources:try Self.load(device:device,library:library,baseURL:baseURL,sidecarURL:sidecarURL,advancedClip:true))
    }
    struct AsterionPrepared {
        fileprivate let owner,ticket,receipt:UUID
        fileprivate let command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,color,depth:MTLTexture
        fileprivate let draw:CityVehicleDrawPlan,look:ZxcAppearanceSelectionOwner.Snapshot,kit:ZxcX34KitFrame?
        @MainActor var expectedOpaque:Int {kit?.expectedOpaque ?? 5}
    }
    func prepareAsterion(_ p:CityAsterionCorePacket,command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,current:()->Bool)throws->AsterionPrepared {
        guard asterionOwned,!encoding,!advancedBusy,current(),binding==nil,
              let color=descriptor.colorAttachments[0].texture,let depth=descriptor.depthAttachment.texture else{throw CityVehicleDrawError.staleAfterScene}
        asterionTicket=nil;asterionEncoder=nil;asterionPhase=0
        try validate(command:command,descriptor:descriptor,view:p.player.view)
        let kit=p.look.prepared.descriptor.equipped == .stock ? nil : try ZxcX34KitFrame(camera:p.scene.source.camera,acceptedLook:p.look,sourceID:p.scene.source.sourceID,stock:p.player)
        if let kit {try ZxcCityOpaqueKit.validate(kit:kit.kit,source:.init(vertices:gpu.opaqueVertex,indices:gpu.opaqueIndex),device:device)}
        guard current() else{throw CityVehicleDrawError.staleAfterScene}
        let ticket=UUID();asterionTicket=ticket
        return .init(owner:id,ticket:ticket,receipt:p.scene.source.sourceID,command:command,descriptor:descriptor,color:color,depth:depth,draw:p.player,look:p.look,kit:kit)
    }
    private func checkAsterion(_ plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws {
        guard asterionOwned,current(),plan.owner==id,asterionTicket==plan.ticket,plan.receipt==p.scene.source.sourceID,
              plan.descriptor.colorAttachments[0].texture===plan.color,plan.descriptor.depthAttachment.texture===plan.depth else{throw CityVehicleDrawError.staleAfterScene}
        try validate(command:plan.command,descriptor:plan.descriptor,view:plan.draw.view)
    }
    func opaqueAsterion(_ e:MTLRenderCommandEncoder,plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws->Int {
        try checkAsterion(plan,source:p,current:{current()})
        guard asterionPhase==0,asterionEncoder==nil,e.device===device else{throw CityVehicleDrawError.invalidPass}
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        let n=try emitAdvancedGeometry(e,draw:plan.draw,look:plan.look,appearance:plan.kit)
        guard n==plan.expectedOpaque,current() else{throw CityVehicleDrawError.staleAfterScene}
        asterionPhase=1;asterionEncoder=ObjectIdentifier(e as AnyObject);return n
    }
    func opticsAsterion(_ e:MTLRenderCommandEncoder,plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws->Int {
        try checkAsterion(plan,source:p,current:{current()})
        guard asterionPhase==1,asterionEncoder==ObjectIdentifier(e as AnyObject),e.device===device else{throw CityVehicleDrawError.invalidPass}
        defer{asterionTicket=nil;asterionEncoder=nil;asterionPhase=2}
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        emitOptical(e,plan:plan.draw,finish:ZxcX34FinishBinding.override(plan.look,stockPaint:gpu.paint,stockRim:gpu.rim))
        guard current()else{throw CityVehicleDrawError.staleAfterScene}
        return 1
    }
    func isOwned(by expected:MTLDevice)->Bool {''')
 # Extract the exact original player rendering into one common helper,
 # including preexisting kit, finish and wheel handling.
 a=s.index('        let n:Int\n        let finish=ZxcX34FinishBinding.override(prepared.source.acceptedLook')
 b=s.index('        guard n==prepared.expectedOpaque',a)
 block=s[a:b]
 common=block.replace('prepared.source.acceptedLook','look').replace('prepared.source.appearance','appearance').replace('let draw=prepared.source.draw,c=draw.view.projection','let c=draw.view.projection').replace('prepared.source.draw','draw')
 s=s[:a]+'''        let n=try emitAdvancedGeometry(encoder,draw:prepared.source.draw,look:prepared.source.acceptedLook,appearance:prepared.source.appearance)
'''+s[b:]
 s=edit(s,'    /// One actual original combined optical mesh is one transparent sort','''    private func emitAdvancedGeometry(_ encoder:MTLRenderCommandEncoder,draw:CityVehicleDrawPlan,look:ZxcAppearanceSelectionOwner.Snapshot,appearance:ZxcX34KitFrame?)throws->Int {
'''+common+'''        return n
    }
    /// One actual original combined optical mesh is one transparent sort''')
 return s

def parked(s,edit):
 # Same existing two buffer allocations, same shader and bounded draw chunks.
 # The new order belongs to the actual expanded scene, never old Orbital seed.
 s=edit(s,'    private var prepared:UUID?,busy=false','''    private var prepared:UUID?,busy=false
    private var asterionSort:CityAsterionParkedSort?,asterionPhysical:ObjectIdentifier?''')
 s=edit(s,'    private func check(_ plan:Plan,command:MTLCommandBuffer,descriptor d:MTLRenderPassDescriptor)throws->(MTLTexture,MTLTexture){','''    struct AsterionPrepared {
        fileprivate let owner,source:UUID
        fileprivate let physical:ObjectIdentifier
        fileprivate let command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor
        fileprivate let vectors:[SIMD4<Float>],batches:[CityParkedTrafficSelection.Batch],order:[Int],sort:CityAsterionParkedSort
    }
    func prepareAsterion(_ p:CityAsterionCorePacket,command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,current:()->Bool)throws->AsterionPrepared {
        let f=p.parked,m=p.scene.material.vectors
        guard current(),command.device===device,command.status == .notEnqueued,
              descriptor.colorAttachments[0].texture?.device===device,descriptor.depthAttachment.texture?.device===device,
              f.stamp.physicalOwner==p.scene.source.camera.pose.physicalOwner,
              asterionPhysical.map({$0==f.stamp.physicalOwner}) ?? true else{throw CityParkedTrafficError.stale}
        var sort=try asterionSort ?? CityAsterionParkedSort(archive:archive)
        let order=try sort.order(selection:f.selection,clip:p.scene.source.camera.view.glClip),batches=f.selection.batches
        guard batches.count==4 else{throw CityParkedTrafficError.source}
        for (k,b) in batches.enumerated(){guard b.ids.count<=63,b.columns.count==b.ids.count*4,b.ids.allSatisfy({(0..<63).contains($0)&&archive.sites[$0].color==k})else{throw CityParkedTrafficError.source}}
        let words=p.scene.clip+[m[0],m[1],m[2],m[3],SIMD4(m[12].x,m[13].x,m[13].y,Float(p.scene.input.height))]
        return .init(owner:id,source:p.scene.source.sourceID,physical:f.stamp.physicalOwner,command:command,descriptor:descriptor,vectors:words,batches:batches,order:order,sort:sort)
    }
    func encodeAsterion(_ encoder:MTLRenderCommandEncoder,plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws->Int {
        guard current(),plan.owner==id,plan.source==p.scene.source.sourceID,encoder.device===device,plan.command.status == .notEnqueued else{throw CityParkedTrafficError.stale}
        if !plan.order.isEmpty {
            encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none);encoder.setFrontFacing(.counterClockwise)
            encoder.setDepthBias(0,slopeScale:0,clamp:0);encoder.setTriangleFillMode(.fill)
            plan.vectors.withUnsafeBufferPointer{u in encoder.setVertexBytes(u.baseAddress!,length:144,index:2);encoder.setFragmentBytes(u.baseAddress!,length:144,index:2)}
        }
        var calls=0
        for k in plan.order {
            guard current() else{throw CityParkedTrafficError.stale}
            let b=plan.batches[k],m=archive.models[k];encoder.setVertexBuffer(vertices,offset:m.vertexOffset,index:0)
            b.columns.withUnsafeBufferPointer{cols in
                for start in stride(from:0,to:cols.count,by:192){
                    let n=min(192,cols.count-start),instances=n/4
                    encoder.setVertexBytes(cols.baseAddress!.advanced(by:start),length:n*16,index:1)
                    encoder.drawIndexedPrimitives(type:.triangle,indexCount:m.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:m.indexOffset,instanceCount:instances)
                    calls+=1
                }
            }
        }
        guard current() else{throw CityParkedTrafficError.stale}
        return calls
    }
    /// Only after the enclosing shared transaction actually encoded and
    /// all other layers passed. Failed/abandoned command cannot prime cache.
    func commitAsterion(_ plan:AsterionPrepared,source p:CityAsterionCorePacket,current:()->Bool)throws {
        guard current(),plan.owner==id,plan.source==p.scene.source.sourceID else{throw CityParkedTrafficError.stale}
        asterionPhysical=plan.physical;asterionSort=plan.sort
    }
    private func check(_ plan:Plan,command:MTLCommandBuffer,descriptor d:MTLRenderPassDescriptor)throws->(MTLTexture,MTLTexture){''')
 return s

def scene(s,edit):
 s=edit(s,'let terrain,facade,street,traffic,skyline,streetGlow,omittedDynamicIndices:Int','''let terrain,facade,street,traffic,skyline,streetGlow,omittedDynamicIndices:Int
        var player=0,sky=0,palms=0,parked=0,optics=0''')
 s=edit(s,'    private let skyline:CitySkylineMetal','''    private let skyline:CitySkylineMetal
    struct CoreAssets {
        let sky:CityAdvancedSkyGeometry, palm:NativePalmPack,palmCatalogue:CityAdvancedPalmCatalogue,parked:CityParkedTrafficArchive
        let zxcBase,zxcSidecar:URL
    }
    struct CoreLibraries {let player,sky,palm,parked:MTLLibrary}
    private struct CoreOwners {
        let player:NativeCityVehicleDraw,sky:CityAdvancedSkyMetal,palms:CityAdvancedPalmMetal,parked:CityParkedTrafficMetal
    }
    private let core:CoreOwners?''')
 s=edit(s,'streetLibrary:MTLLibrary,skylineLibrary:MTLLibrary)throws {','streetLibrary:MTLLibrary,skylineLibrary:MTLLibrary,coreAssets:CoreAssets?=nil,coreLibraries:CoreLibraries?=nil)throws {')
 s=edit(s,'        skyline=try CitySkylineMetal(device:d,library:skylineLibrary,resource:distant)','''        skyline=try CitySkylineMetal(device:d,library:skylineLibrary,resource:distant)
        if let assets=coreAssets,let libs=coreLibraries {
            core=try .init(player:NativeCityVehicleDraw.makeAsterion(device:d,library:libs.player,baseURL:assets.zxcBase,sidecarURL:assets.zxcSidecar),
                sky:CityAdvancedSkyMetal(device:d,library:libs.sky,terrain:resources.terrain,geometry:assets.sky,uploadCommand:upload,sharedTextures:terrain.materialTextures()),
                palms:CityAdvancedPalmMetal(device:d,library:libs.palm,pack:assets.palm,catalogue:assets.palmCatalogue),
                parked:CityParkedTrafficMetal(device:d,library:libs.parked,archive:assets.parked))
        }else{
            guard coreAssets==nil,coreLibraries==nil else{throw CityHeliosRenderFailureX43.scope}
            core=nil
        }''')
 s=edit(s,'        guard current(),let e=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityHeliosRenderFailureX43.encoderUnavailable}','''        if let core {
            let full=try CityAsterionCorePacket(p)
            let vehicle=try core.player.prepareAsterion(full,command:command,descriptor:descriptor,current:{current()})
            let parked=try core.parked.prepareAsterion(full,command:command,descriptor:descriptor,current:{current()})
            try core.sky.validateAsterion(full,color:color,depth:depth,current:{current()})
            try core.palms.validateAsterion(full,color:color,depth:depth,current:{current()})
            let result=try CityX34SharedPassTransaction.encode(expectedPlayerOpaque:vehicle.expectedOpaque,current:{current()},
                preflight:{guard current(),command.status == .notEnqueued else{throw CityHeliosRenderFailureX43.stale}},
                transparentOrder:full.transparentOrder,open:{
                    guard let e=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityHeliosRenderFailureX43.encoderUnavailable}
                    e.setViewport(.init(originX:0,originY:0,width:Double(i.width),height:Double(i.height),znear:0,zfar:1))
                    e.setScissorRect(.init(x:0,y:0,width:i.width,height:i.height));return e
                },close:{$0.endEncoding()},opaque:{layer,e in
                    switch layer {
                    case .playerOpaque:return try core.player.opaqueAsterion(e,plan:vehicle,source:full,current:{current()})
                    case .parked:return try core.parked.encodeAsterion(e,plan:parked,source:full,current:{current()})
                    case .buildingsNear:return try self.facade.encodeAsterion(e,packet:p,inner:true,current:{current()})
                    case .palms:
                        let r=try core.palms.encodeAsterion(full,encoder:e,color:color,depth:depth,current:{current()})
                        return r.drew ? 1:0
                    case .streetOpaque:return try self.street.encodeOpaque(e,full:streetPlan)
                    case .movingTraffic:
                        let r=try self.traffic.encode(e,descriptor:descriptor,plan:trafficPlan)
                        guard r.sedanIDs==pop.traffic.sedanIDs,r.truckIDs==pop.traffic.truckIDs else{throw CityHeliosRenderFailureX43.stale}
                        return r.drawCalls
                    case .terrainInner,.terrainOuter:return try self.terrain.encodeAsterion(p,outer:layer == .terrainOuter,encoder:e,color:color,depth:depth,current:{current()})
                    case .buildingsFade:return try self.facade.encodeAsterion(e,packet:p,inner:false,current:{current()})
                    case .skyline:return try self.skyline.encodeAsterion(p,encoder:e,color:color,depth:depth,current:{current()})
                    case .sky:return try core.sky.encodeAsterion(full,encoder:e,color:color,depth:depth,current:{current()})
                    }
                },streetGlow:{e in try self.street.encodeGlow(e,full:streetPlan)},
                playerOptics:{e in try core.player.opticsAsterion(e,plan:vehicle,source:full,current:{current()})})
            let lanes=CityX34OpaqueLayer.allCases
            func count(_ layer:CityX34OpaqueLayer)->Int{result.opaque[lanes.firstIndex(of:layer)!]}
            guard current(),count(.terrainInner)+count(.terrainOuter)==p.terrain.batches.count,
                  count(.buildingsNear)+count(.buildingsFade)==p.expectedFacadeDraws,
                  count(.streetOpaque)==streetPlan.opaqueDraws,result.streetGlow==streetPlan.pointDraws,
                  count(.playerOpaque)==vehicle.expectedOpaque,count(.sky)==1,result.playerOptics==1 else{throw CityHeliosRenderFailureX43.stale}
            try core.parked.commitAsterion(parked,source:full,current:{current()})
            return .init(terrain:count(.terrainInner)+count(.terrainOuter),facade:count(.buildingsNear)+count(.buildingsFade),
                street:count(.streetOpaque),traffic:count(.movingTraffic),skyline:count(.skyline),streetGlow:result.streetGlow,
                omittedDynamicIndices:p.omittedDynamicIndices,player:count(.playerOpaque),sky:count(.sky),palms:count(.palms),parked:count(.parked),optics:result.playerOptics)
        }
        guard current(),let e=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityHeliosRenderFailureX43.encoderUnavailable}''')
 return s
