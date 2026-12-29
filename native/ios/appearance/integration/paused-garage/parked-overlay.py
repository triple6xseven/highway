#!/usr/bin/env python3
"""Repair the distinct parked-traffic pause admission in the disposable graph.

The original 4-owner graph and sealed engineering39 are preserved. Apply this
only as a new candidate and requalify the resulting full source graph.
"""
import hashlib,shutil,sys
from pathlib import Path
H={
    'CityPracticeStage.swift':'47cede6ca4abc74da232271fe776fbad3c9276af4ce01fa013fe8ee329a9b8fd',
    'CityParkedTrafficAuthority.swift':'ba38aaf054af69efe723ca9588bd37076f3024b6292378c364eea90d4917bcb8',
    'CityX34PopulationMetalResources.swift':'49d92e2ad9ef9bffef48d2f1f2b79030be1f1786670a188e3ecb14a6acf96162',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def change(s,a,b):
    if s.count(a)!=1:raise ValueError('parked owner anchor drift '+a[:120])
    return s.replace(a,b,1)
def stage(s):
    s=change(s,'    private var composedPhaseCurrent:Bool {','''    private var parkedGarageScopeID:UUID? {
        guard garageSourceCurrent else{return nil}
        return pausedGarage?.id
    }
    private var composedPhaseCurrent:Bool {''')
    s=change(s,'adverts:streetOwner.sharedAdvertMetal,upload:upload,materialOwner:source.material,first:initial)',
             'adverts:streetOwner.sharedAdvertMetal,upload:upload,materialOwner:source.material,first:initial,\n                    pausedScope:{[weak self] in self?.parkedGarageScopeID})')
    return s+'''
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE
extension CityPracticeStage {
    // Real private Stage session and exact same permission used by Metal.
    func parkedOwnerForHost(registry:CityTrafficRegistry,archive:CityParkedTrafficArchive,allowGarage:Bool)throws->CityParkedTrafficAuthority {
        try CityParkedTrafficAuthority(session:session,registry:registry,archive:archive,
            pausedScope:{[weak self] in allowGarage ? self?.parkedGarageScopeID : nil})
    }
}
#endif
'''
def parked(s):
    s=change(s,'let physicalOwner:ObjectIdentifier,tick:Int,clock:Double,warp:Int,x,z:Double}', 'let physicalOwner:ObjectIdentifier,tick:Int,clock:Double,warp:Int,x,z:Double;let garageScope:UUID?}')
    s=change(s,'    private var active:Run?,current:UUID?,retired=false','    private let pausedScope:()->UUID?\n    private var active:Run?,current:UUID?,retired=false')
    s=change(s,'init(session:CityVehicleSession,registry:CityTrafficRegistry,archive:CityParkedTrafficArchive)throws {','init(session:CityVehicleSession,registry:CityTrafficRegistry,archive:CityParkedTrafficArchive,pausedScope:@escaping()->UUID?={nil})throws {\n        self.pausedScope=pausedScope')
    s=change(s,'guard !retired,let session,session.lease==lease,!session.paused else{throw CityParkedTrafficError.retired}',
             '''guard !retired,let session,session.lease==lease else{throw CityParkedTrafficError.retired}
        let scope=session.paused ? pausedScope():nil
        guard !session.paused || scope != nil else{throw CityParkedTrafficError.retired}''')
    s=change(s,'clock:h.clock,warp:warp,x:p.x,z:p.z),h)','clock:h.clock,warp:warp,x:p.x,z:p.z,garageScope:scope),h)')
    return s
def metal(s):
    s=change(s,'upload:MTLCommandBuffer,materialOwner:CityAdvancedClearMaterialOwner,first:CityAdvancedClearMaterialFrame)throws {',
             'upload:MTLCommandBuffer,materialOwner:CityAdvancedClearMaterialOwner,first:CityAdvancedClearMaterialFrame,pausedScope:@escaping()->UUID?={nil})throws {')
    return change(s,'CityParkedTrafficAuthority(session:session,registry:registry,archive:archive)',
                  'CityParkedTrafficAuthority(session:session,registry:registry,archive:archive,pausedScope:pausedScope)')
def main(source,out):
    source,out=source.resolve(),out.resolve()
    if out.exists() or source in out.parents:raise ValueError('new independent graph required')
    if len(list(source.iterdir()))!=192:raise ValueError('paused source graph size')
    for n,h in H.items():
        p=source/n
        if p.is_symlink() or sha(p.read_bytes())!=h:raise ValueError('unreviewed parked preimage '+n)
    shutil.copytree(source,out)
    for n,f in zip(H,(stage,parked,metal)):
        p=out/n;p.write_text(f(p.read_text()))
        print('parked owner',n,sha(p.read_bytes()))
    print('ASHLEY_PAUSED_PARKED_OWNER_PASS changed=3 inputs=192 newRuntimeCandidate=true sealed39Unchanged=true',flush=True)
if __name__=='__main__':main(*map(Path,sys.argv[1:]))
