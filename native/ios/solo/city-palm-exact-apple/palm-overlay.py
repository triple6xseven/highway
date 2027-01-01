#!/usr/bin/env python3
"""Private source experiment; unchanged authored shader and one old mesh."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).parent
def sha(x):return hashlib.sha256(x).hexdigest()
def once(s,a,b):
 assert s.count(a)==1,(a[:150],s.count(a));return s.replace(a,b,1)
def owner(raw):
 assert sha(raw)=='19810fb2e933d5ff9dd892b4610e13b11432e9d9acb501a2d7f6f1c305997bed'
 s=raw.decode()
 # The options are test-only, fail-closed in all existing other targets.
 a='    private let device:MTLDevice,id=UUID(),catalogue:CityAdvancedPalmCatalogue,palm:NativePalmMetal'
 assert a in s
 s=once(s,a,a+'''
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private let exactClipBounds:CityPalmClipCertificate.Bounds?
    private var exactClipEnabled=false
    struct ExactClipEvidence {
        let sourceIDs,submittedIDs,removedIDs:[Int]
        let upper:[Double]
    }
    private(set) var exactClipEvidence:ExactClipEvidence?
    func enableExactClipForTest(_ enabled:Bool){exactClipEnabled=enabled;exactClipEvidence=nil}
    #endif''')
 a='        self.device=device;self.catalogue=catalogue'
 s=once(s,a,a+'''
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        // NativePalmPack.decode checked all 3,356 exact source vertices
        // and the independent authenticated catalog/header bounds at load.
        let b=pack.restBounds
        exactClipBounds=CityPalmClipCertificate.Bounds(
            lo:SIMD3(Float(b.min[0]),Float(b.min[1]),Float(b.min[2])),
            hi:SIMD3(Float(b.max[0]),Float(b.max[1]),Float(b.max[2])))
        #endif''')
 a='        return try draw(p.palms,encoder:e,current:{current()})'
 s=once(s,a,'''        #if HIGHWAY_CITY_STAGE_METAL_TEST
        return try draw(p.palms,encoder:e,current:{current()},exactClipTest:true)
        #else
        return try draw(p.palms,encoder:e,current:{current()})
        #endif''')
 a='    private func draw(_ p:CityAdvancedPalmPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool)throws->NativePalmDrawReceipt {'
 s=once(s,a,'''    private func draw(_ p:CityAdvancedPalmPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool,exactClipTest:Bool=false)throws->NativePalmDrawReceipt {''')
 a='        let receipt=try palm.draw(e,projection:simd_float4x4(columns:(c[0],c[1],c[2],c[3])),parameters:p.material,batch:p.selection.batch,mode:.stock)\n        guard receipt.siteIDs==p.selection.batch.siteIDs,current()else{throw CityAdvancedPalmError.stale}'
 s=once(s,a,'''        var submitted=p.selection.batch
        #if HIGHWAY_CITY_STAGE_METAL_TEST
        if exactClipTest {
            let original=p.selection.batch
            var removed=[Int](),upper=[Double]()
            if exactClipEnabled,let bounds=exactClipBounds {
                var kept=[NativePalmDrawSite]();kept.reserveCapacity(original.count)
                for i in original.siteIDs.indices {
                    let m=original.models[i],id=original.siteIDs[i]
                    if let cert=CityPalmClipCertificate.reject(bounds:bounds,model:[m.right,m.up,m.back,m.translation],clip:c) {
                        removed.append(id);upper.append(cert.upper)
                    }else{kept.append(.init(siteID:id,matrix:m))}
                }
                if !removed.isEmpty {submitted=try NativePalmDrawBatch(kept)}
            }
            exactClipEvidence=.init(sourceIDs:original.siteIDs,submittedIDs:submitted.siteIDs,removedIDs:removed,upper:upper)
        }
        #endif
        let receipt=try palm.draw(e,projection:simd_float4x4(columns:(c[0],c[1],c[2],c[3])),parameters:p.material,batch:submitted,mode:.stock)
        guard receipt.siteIDs==submitted.siteIDs,current()else{throw CityAdvancedPalmError.stale}'''.replace('exactClipEvidence=.init','exactClipEvidence = .init'))
 return s.encode()
def scene(raw):
 assert sha(raw)=='b350343717c461cb8a7e2e758a4de38149b46e3e8a15156d8fab18936558266d'
 a='    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}\n'
 return once(raw.decode(),a,a+'''    func enableExactPalmClipForTest(_ enabled:Bool){core?.palms.enableExactClipForTest(enabled)}
    var exactPalmClipEvidenceForTest:CityAdvancedPalmMetal.ExactClipEvidence?{core?.palms.exactClipEvidence}
''').encode()
def main():
 graph,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=False)
 for n,b in [('CityAdvancedPalmMetal.swift',owner((graph/'CityAdvancedPalmMetal.swift').read_bytes())),('CityAsterionSceneMetal.swift',scene((graph/'CityAsterionSceneMetal.swift').read_bytes())),('CityPalmClipCertificate.swift',(HERE/'CityPalmClipCertificate.swift').read_bytes())]:
  (out/n).write_bytes(b);print(n,sha(b))
if __name__=='__main__':main()
