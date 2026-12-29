#!/usr/bin/env python3
"""Only exact X43 disposable Stage + shell binder: no tracked source edits."""
from pathlib import Path
from hashlib import sha256
import sys
stage,binder=map(Path,sys.argv[1:3])
def checked(p,pins):
    b=p.read_bytes();assert sha256(b).hexdigest() in pins,(p,sha256(b).hexdigest());return b.decode()
def one(s,a,b):
    if s.count(a)!=1:raise ValueError('X44 exact anchor '+a[:120]);
    return s.replace(a,b,1)
joined=binder.name=='CityHeliosProductBindingX43.swift'
assert joined or binder.name=='CityHeliosProductBindingX42.swift'
s=checked(stage,{'47dfe827ce70621151d6e4ac50a1bc993faee10f5a4be1c62158447a8bb11db2','6ab8c08f8ad0bfdb69429752a3b608e86c243c6f18ff094c58fb43355fd10046'} if joined else {'00341e89fafccff5fb4f729dd5ecf3a41d73bea3574d472e871276689396a04a','00a7eefaa7582c36c0674d4d5ce82576c923b44b6e92247b720bec10971d8482'})
s=one(s,'        let poseRun:CityAdvancedVehiclePoseBinding.Run\n        var clock=0.0,started=false,receipt:CityHeliosRenderReceiptX43?',
       '        let poseRun:CityAdvancedVehiclePoseBinding.Run\n        let x44Material:CityHeliosProductMaterialOwnerX44\n        var clock=0.0,started=false,receipt:CityHeliosRenderReceiptX43?')
s=one(s,'            camera=CityAdvancedChaseCamera(binding:pose,world:resources.world)\n            skyline=CitySkylineSelector(resource:resources.skyline)',
       '            camera=CityAdvancedChaseCamera(binding:pose,world:resources.world)\n            x44Material=CityHeliosProductMaterialOwnerX44(camera:camera)\n            skyline=CitySkylineSelector(resource:resources.skyline)')
s=one(s,'            receipt=nil;attempted=nil\n            try? camera.retire();try? pose.retire()',
       '            receipt=nil;attempted=nil\n            try? x44Material.retire();try? camera.retire();try? pose.retire()')
s=one(s,'            guard let result else{throw CityHeliosRenderFailureX43.stale}\n            clock+=dt;started=true;receipt=result;return result',
'''            guard let result else{throw CityHeliosRenderFailureX43.stale}
            // Same actual camera and interval. Independent typed source owner
            // never takes the structural receipt's raw material words as input.
            guard let material=try x44Material.sample(result.camera),material.camera.id==result.camera.id,
                  material.material.words==result.materialWords,material.sourceClock==clock+dt
            else{throw CityHeliosProductMaterialErrorX44.invalidSource}
            clock+=dt;started=true;receipt=result;return result''')
s+='''
// Additive X44 structural material seam on the actual existing Stage owner.
// This does not claim an X43 attempt, remove any blocker, or authorize GPU.
extension CityPracticeStage {
    func x44CurrentHeliosMaterial(_ sourceReceipt:CityHeliosRenderReceiptX43)throws->CityHeliosProductMaterialFrameX44?{
        guard x43CurrentHeliosSource(sourceReceipt),let source=heliosX43Source else{return nil}
        let m=try source.x44Material.accepted(for:sourceReceipt.camera)
        guard m?.camera.id==sourceReceipt.camera.id,m?.material.words==sourceReceipt.materialWords,
              x43CurrentHeliosSource(sourceReceipt) else{return nil}
        return m
    }
    func x44AcceptsHeliosMaterial(_ m:CityHeliosProductMaterialFrameX44,source r:CityHeliosRenderReceiptX43)throws->Bool{
        guard let source=heliosX43Source,let current=try x44CurrentHeliosMaterial(r),current.id==m.id else{return false}
        return try source.x44Material.accepts(m)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Exercise genuine duplicate source rejection; this creates no source.
    func x44DuplicateMaterialForHost(_ r:CityHeliosRenderReceiptX43)throws->Bool{
        guard x43CurrentHeliosSource(r),let s=heliosX43Source else{return false}
        return try s.x44Material.sample(r.camera) != nil
    }
    #endif
}
extension CityHeliosProductSession {
    func x44CurrentRenderMaterial(_ r:CityHeliosRenderReceiptX43)throws->CityHeliosProductMaterialFrameX44?{try stage.x44CurrentHeliosMaterial(r)}
    func x44AcceptsRenderMaterial(_ m:CityHeliosProductMaterialFrameX44,source r:CityHeliosRenderReceiptX43)throws->Bool{try stage.x44AcceptsHeliosMaterial(m,source:r)}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func x44DuplicateMaterialForHost(_ r:CityHeliosRenderReceiptX43)throws->Bool{try stage.x44DuplicateMaterialForHost(r)}
    #endif
}
'''
b=checked(binder,{'4a64760d5978c0c4f595c494f18d28f72d3a4bca2aeb9620d1ba7ff8c2670dcc'} if joined else {'73ceb543212a7d5f888d7675c6ab8a54af42b8d54f1e544454d2cff0b27b958c'})
extra='''
extension CityHeliosProductBindingX42 {
    func x44CurrentRenderMaterial(_ r:CityHeliosRenderReceiptX43)throws->CityHeliosProductMaterialFrameX44?{try session.x44CurrentRenderMaterial(r)}
    func x44AcceptsRenderMaterial(_ m:CityHeliosProductMaterialFrameX44,source r:CityHeliosRenderReceiptX43)throws->Bool{try session.x44AcceptsRenderMaterial(m,source:r)}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func x44DuplicateMaterialForHost(_ r:CityHeliosRenderReceiptX43)throws->Bool{try session.x44DuplicateMaterialForHost(r)}
    #endif
}
'''
b+=extra.replace('CityHeliosProductBindingX42','CityHeliosProductBindingX43') if joined else extra
stage.write_text(s);binder.write_text(b)
print('X44 generated Stage',sha256(stage.read_bytes()).hexdigest(),'binder',sha256(binder.read_bytes()).hexdigest())
if len(sys.argv)==4:
    main=Path(sys.argv[3]);m=checked(main,{'a8ef02f493ac28dac800da58cff1e75e1c81c0fe0a13a15a0184daeaddb10fbf'} if joined else {'5f5a3aec21aee64079dfcd8a544e4d211caa167dafebb517a5d4e1e0d6b45848'})
    m=one(m,'        let audit=X43Audit()','        let audit=X43Audit()\n        try X44MaterialAudit.controlled(world:original.world)')
    m=one(m,'@MainActor final class X43Audit {','@MainActor final class X43Audit {\n    let x44=X44MaterialAudit()')
    m=one(m,'        let camera=got.camera,v=camera.view,p=camera.pose.pose','        try x44.compare(got,want,consumer:consumer)\n        let camera=got.camera,v=camera.view,p=camera.pose.pose')
    m=one(m,'        try require(!consumer.x43CurrentRenderSource(receipt),"stale receipt retained")','        try x44.stale(receipt,consumer:consumer)\n        try require(!consumer.x43CurrentRenderSource(receipt),"stale receipt retained")')
    m=one(m,'        try require(frames==1202 && words==76928','        try x44.finish()\n        try require(frames==1202 && words==76928')
    m=one(m,'        let lockedBefore=locked.readout','''        let lockedBefore=locked.readout
        let actualMaterial=try need(recovery.x44CurrentRenderMaterial(afterRecover),"current recovered material")
        try require(try locked.x44CurrentRenderMaterial(afterRecover)==nil && !locked.x44AcceptsRenderMaterial(actualMaterial,source:afterRecover),"foreign stage material accepted")
        try require(actualMaterial.camera.resetView && actualMaterial.sourceClock==0,"new recovered clock")''')
    if joined:
        m=one(m,'                        rendered=frame;outerStructural+=1','''                        let typed=try need(consumer.x44CurrentRenderMaterial(frame),"outer actual typed source missing")
                        try require(typed.material.words==frame.materialWords && typed.camera.id==frame.camera.id && !typed.productionAvailable && consumer.x44AcceptsRenderMaterial(typed,source:frame),"outer structural material false authority")
                        rendered=frame;outerStructural+=1''')
        m=one(m,'                print("X44_OUTER_VISUAL_REFUSED','                print("X44_OUTER_MATERIAL_PASS actual structural source count=\\(outerStructural), owner132 blocked")\n                print("X44_OUTER_VISUAL_REFUSED')
    main.write_text(m)
    print('X44 generated host',sha256(main.read_bytes()).hexdigest())
