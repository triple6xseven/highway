import Metal
import simd

/// X34 body layer only. Stage retains its single encoder, GL clip pipeline,
/// .lessEqual depth, private stock buffers and transparent sort. This adapter
/// neither owns a renderer nor changes any command, pose or receipt authority.
@MainActor enum ZxcCityOpaqueKit {
    enum Failure:Error {case foreignResource,invalidFrame}
    static let body=0..<45_948
    // Index offsets in the pinned, already validated STOCK opaque buffer.
    // 3 slices: avoid 182,400 bytes of permanent duplicate index storage.
    static let first=0..<12_198,second=12_372..<25_956,last=26_130..<45_948
    static let fl=45_948..<48_660,fr=48_660..<51_372,rl=51_372..<54_084,rr=54_084..<56_796
    struct Wheels { let fl,fr,rl,rr:simd_float4x4 }
    struct SourceBuffers {let vertices,indices:MTLBuffer}
    static func validate(kit:ZxcAccessoryKitStore.Prepared,source:SourceBuffers,device:MTLDevice)throws {
        guard kit.descriptor.vehicleID==31,source.vertices.device===device,source.indices.device===device,
              source.vertices.length==23_484*48,source.indices.length==56_796*4,
              source.vertices !== source.indices,kit.supportsBoundOpaque(on:device)
        else{throw Failure.foreignResource}
    }
    static func expectedDraws(_ kit:ZxcAccessoryKitStore.Prepared)->Int {
        (kit.suppressFactoryWing ? 7:5)+kit.accessoryDraws
    }
    /// Called only AFTER X34's exact look/frame/command checks. Opaque order
    /// matches source tailoredBody: original body, fitted geometry, wheels.
    /// No setup, file I/O, allocation of GPU resources or new shader state.
    static func encode(_ e:MTLRenderCommandEncoder,kit:ZxcAccessoryKitStore.Prepared,source:SourceBuffers,
                       bodyUniform:ZxcMaterialUniforms,wheels:Wheels)throws->Int {
        try validate(kit:kit,source:source,device:e.device)
        func finite(_ v:SIMD4<Float>)->Bool {v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite}
        func matrix(_ m:simd_float4x4)->Bool {finite(m.columns.0) && finite(m.columns.1) && finite(m.columns.2) && finite(m.columns.3)}
        guard matrix(bodyUniform.viewProjection),matrix(bodyUniform.model),matrix(wheels.fl),matrix(wheels.fr),matrix(wheels.rl),matrix(wheels.rr),
              finite(bodyUniform.eyeBrake),finite(bodyUniform.paint),finite(bodyUniform.rim),(0...1).contains(bodyUniform.eyeBrake.w)
        else{throw Failure.invalidFrame}
        var uniform=bodyUniform,count=0
        func stock(_ r:Range<Int>) {
            e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:.uint32,indexBuffer:source.indices,
                                    indexBufferOffset:r.lowerBound*MemoryLayout<UInt32>.stride);count+=1
        }
        func wheel(_ m:simd_float4x4,_ r:Range<Int>) {
            uniform.model=m
            e.setVertexBytes(&uniform,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
            stock(r)
        }
        e.setVertexBuffer(source.vertices,offset:0,index:0)
        e.setVertexBytes(&uniform,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
        if kit.suppressFactoryWing {stock(first);stock(second);stock(last)} else {stock(body)}
        count += try kit.emitBoundOpaqueParts(e)
        if !kit.accessoryIDs.isEmpty {e.setVertexBuffer(source.vertices,offset:0,index:0)}
        wheel(wheels.fl,fl);wheel(wheels.fr,fr);wheel(wheels.rl,rl);wheel(wheels.rr,rr)
        return count
    }
}
