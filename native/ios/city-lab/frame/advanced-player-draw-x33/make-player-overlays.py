"""Generate exact reviewed disposable legacy-owner overlays, never edit repo source."""
import argparse,hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
OLD=FRAME/'vehicle-draw'
SHADER=FRAME.parent.parent/'renderer/materials/ZxcMaterialShaders.metal'
def pinned(path,want):
    b=path.read_bytes()
    if hashlib.sha256(b).hexdigest()!=want:raise ValueError('reviewed original source changed '+str(path))
    return b.decode()
def replace(s,old,new,count=1):
    if s.count(old)!=count:raise ValueError('source seam drift '+old[:100])
    return s.replace(old,new)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);a=p.parse_args()
    d=a.out
    if d.exists():raise ValueError('fresh disposable overlay directory required')
    d.mkdir()
    contract=pinned(OLD/'CityVehicleDrawContract.swift','16b8d1fbee20a23833bbecb5d444f05ed0224cf770c8461b1ab28aa4f8514b3e')
    contract+=(HERE/'AdvancedPlayerContract.swift.txt').read_text()
    renderer=pinned(OLD/'NativeCityVehicleDraw.swift','34413c27e25136a14149974c655c69870d55643adb05112bc25f330f13fb51ae')
    renderer=replace(renderer,'    private let gpu:GPU\n','''    private let gpu:GPU
    #if HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
    private weak var advancedMaterialOwner:CityAdvancedClearMaterialOwner?
    private var advancedBusy=false,advancedPhase=0
    private var advancedToken,advancedLastStageReceipt:UUID?
    private var advancedEncoder:ObjectIdentifier?
    private init(advancedDevice:MTLDevice,resources:GPU,materialOwner:CityAdvancedClearMaterialOwner){
        device=advancedDevice;gpu=resources;binding=nil;advancedMaterialOwner=materialOwner
    }
    #endif
''')
    renderer=replace(renderer,'private static func load(device:MTLDevice,library:MTLLibrary,baseURL:URL,sidecarURL:URL)throws->GPU',
          'private static func load(device:MTLDevice,library:MTLLibrary,baseURL:URL,sidecarURL:URL,advancedClip:Bool=false)throws->GPU')
    renderer=replace(renderer,'let opaque=try pipeline("zxcMaterialOpaqueVertex","zxcMaterialOpaqueFragment",optic:false)',
          'let opaque=try pipeline(advancedClip ? "zxcAdvancedOpaqueVertex":"zxcMaterialOpaqueVertex",advancedClip ? "zxcAdvancedOpaqueFragment":"zxcMaterialOpaqueFragment",optic:false)')
    renderer=replace(renderer,'let optical=try pipeline("zxcMaterialOpticalVertex","zxcMaterialOpticalFragment",optic:true)',
          'let optical=try pipeline(advancedClip ? "zxcAdvancedOpticalVertex":"zxcMaterialOpticalVertex",advancedClip ? "zxcAdvancedOpticalFragment":"zxcMaterialOpticalFragment",optic:true)')
    # Original Three stock solid material default depth function is LessEqual;
    # X33 shared source ordering requires it. Preserve legacy .less exactly.
    renderer=replace(renderer,'a.depthCompareFunction = .less;a.isDepthWriteEnabled=true',
          'a.depthCompareFunction = advancedClip ? .lessEqual:.less;a.isDepthWriteEnabled=true')
    # Repack the exact authenticated grouped sidecar optical indices in the
    # original source order after omitted halo0, only when loading advanced.
    # One immutable original four-buffer owner; no extra buffer/draw/frame.
    renderer=replace(renderer,'        let g=GPU(opaquePipeline:opaque,opticalPipeline:optical,opaqueDepth:opaqueDepth,opticalDepth:opticalDepth,',
        '''        let opticIndices:[UInt32]
        if advancedClip {
            #if HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
            opticIndices=try CityVehicleDrawPlan.originalOpticalIndices(mesh.opticalIndices)
            #else
            throw CityVehicleDrawError.invalidResource
            #endif
        }else{opticIndices=mesh.opticalIndices}
        let g=GPU(opaquePipeline:opaque,opticalPipeline:optical,opaqueDepth:opaqueDepth,opticalDepth:opticalDepth,''')
    renderer=replace(renderer,'opticIndex:try buffer(mesh.opticalIndices,"City ZXC original optical order")',
        'opticIndex:try buffer(opticIndices,"City ZXC original optical order")')
    oldstart=renderer.index('    private func draw(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,optic:Bool)->Receipt {')
    oldend=renderer.index('    /// A single actual validated sRGB/depth32 attachment pair.',oldstart)
    old=renderer[oldstart:oldend]
    # Extract the original unchanged uniform/pipeline/draw behavior into
    # reusable command helpers. Legacy still performs its exact operations
    # in the same order, including full viewport/scissor, before its own pass.
    new='''    private func emitCommand(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,entry:CityVehicleDrawPlan.Entry,index:MTLBuffer) {
        let c=plan.view.projection,v=simd_float4x4(columns:(c[0],c[1],c[2],c[3]))
        var uniform=ZxcMaterialUniforms(viewProjection:v,model:entry.model.metalMatrix,eyeBrake:plan.eyeBrake,paint:gpu.paint,rim:gpu.rim)
        encoder.setVertexBytes(&uniform,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:entry.indices.count,indexType:.uint32,indexBuffer:index,indexBufferOffset:entry.offsetBytes)
    }
    private func emitOpaque(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan) {
        encoder.setRenderPipelineState(gpu.opaquePipeline);encoder.setDepthStencilState(gpu.opaqueDepth)
        encoder.setFrontFacing(.counterClockwise);encoder.setCullMode(.none)
        encoder.setVertexBuffer(gpu.opaqueVertex,offset:0,index:0)
        for entry in plan.opaque {emitCommand(encoder,plan:plan,entry:entry,index:gpu.opaqueIndex)}
    }
    private func emitOptical(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan) {
        encoder.setRenderPipelineState(gpu.opticalPipeline);encoder.setDepthStencilState(gpu.opticalDepth)
        encoder.setFrontFacing(.counterClockwise);encoder.setCullMode(.back)
        encoder.setVertexBuffer(gpu.opticVertex,offset:0,index:0)
        emitCommand(encoder,plan:plan,entry:plan.optical,index:gpu.opticIndex)
    }
    private func draw(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,optic:Bool)->Receipt {
        encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(plan.view.width),height:Double(plan.view.height),znear:0,zfar:1))
        encoder.setScissorRect(MTLScissorRect(x:0,y:0,width:plan.view.width,height:plan.view.height))
        encoder.setDepthBias(0,slopeScale:0,clamp:0);encoder.setTriangleFillMode(.fill)
        emitOpaque(encoder,plan:plan)
        if optic {emitOptical(encoder,plan:plan)}
        return .init(resource:plan.resource,ownerID:id,tick:plan.snapshot.ticks,reference:plan.view.reference,chaseViewID:plan.view.chaseViewID,opaqueRanges:plan.opaque.map(\\.indices),
                     opticalRange:optic ? plan.optical.indices:nil,actualBufferBytes:gpu.bytes,uniformBytes:(plan.opaque.count+(optic ? 1:0))*176,
                     opaqueDraws:plan.opaque.count,opticalDraws:optic ? 1:0)
    }
'''
    renderer=replace(renderer,old,new)
    renderer+=(HERE/'AdvancedPlayerMetal.swift.txt').read_text()
    shader=pinned(SHADER,'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659')
    shader=replace(shader,'    out.position = u.viewProjection * world;',
                   '    out.position = u.viewProjection * world;\n    out.position.z = 0.5f * (out.position.z + out.position.w);',2)
    for name in ('OpaqueVertex','OpaqueFragment','OpticalVertex','OpticalFragment'):
        shader=replace(shader,'zxcMaterial'+name,'zxcAdvanced'+name)
    for name,source in [('CityVehicleDrawContract.swift',contract),('NativeCityVehicleDraw.swift',renderer),('ZxcAdvancedPlayer.metal',shader)]:
        target=d/name;target.write_text(source)
        print(name,hashlib.sha256(target.read_bytes()).hexdigest())
if __name__=='__main__':main()
