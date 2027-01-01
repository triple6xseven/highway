#!/usr/bin/env python3
"""Private SW205 SDK/offscreen graph only. No product selector changes."""
from pathlib import Path
import hashlib,sys,subprocess,json

def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())

graph,stage,physical,out=map(Path,sys.argv[1:]);files={p.name:p.read_bytes() for p in graph.iterdir()}
assert len(files)==343 and digest(files)=='2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f'
assert sha(stage.read_bytes())=='f3cbb4ac62ab45641a685fe475b766febccd8cf7c416ac0591d8d287cba802d8'
assert sha(physical.read_bytes())=='da15ddc928f65fe1b25900f6b4a235cc9db9ac9a1620a5c5bc74d6366f539283'
subprocess.run([sys.executable,str(stage),str(graph),str(physical),str(out)],check=True)
old='HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY'
new='HIGHWAY_CITY_STAGE_SW205_METAL && HIGHWAY_CITY_STAGE_METAL_TEST'
# The host-only constructor remains strictly host-only. Extend only the
# same scope-admission branches to the separate, private Metal-test flag.
p=out/'CityTileArchive.swift';s=p.read_text();assert s.count(old)==1;p.write_text(s.replace(old,new))
p=out/'CityPracticeStage.swift';s=p.read_text();assert s.count(old)==4
for suffix in ['\n                guard start == .orbital,helios.scope.damageFamily','\n            let damageOrbital=recovery.archive.scope.damageFamily','\n        let damage=scope?.damageFamily==true']:
 assert s.count(old+suffix)==1;s=s.replace(old+suffix,new+suffix)
# No production menu, drawable start/presentation proof, or selector changes.
s+='''
#if HIGHWAY_CITY_STAGE_SW205_METAL && HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
extension CityPracticeStage {
    fileprivate var physicalOwnerForSW205MetalTest:ObjectIdentifier {ObjectIdentifier(session)}
    fileprivate var physicalHeightStoreForSW205MetalTest:(archiveBytes:Int,reads:Int)? {
        guard let a=recoveryResources?.archive,a.scope.damageFamily else{return nil}
        return (a.archiveHeightBytes,a.seekReads)
    }
    fileprivate func sw205OffscreenIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard acceptingFrame,asterionSceneCurrent(f),asterionFrameSource?.attempted==f.interval.id else{throw CityHeliosRenderFailureX43.stale}
        return .init(id:UUID(),stageID:stageID,ownerID:resourceOwner,frameEpoch:epoch,tick:f.tick,viewID:f.camera.id,presentationRequested:false,materialID:f.sourceID)
    }
}
extension CityHeliosProductSession {
    static func qualificationForSW205MetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope.damageFamily,physical.heightRoot != nil else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    var physicalOwnerForSW205MetalTest:ObjectIdentifier{stage.physicalOwnerForSW205MetalTest}
    var physicalHeightStoreForSW205MetalTest:(archiveBytes:Int,reads:Int)?{stage.physicalHeightStoreForSW205MetalTest}
    func observeSW205MetalTest(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    func sw205OffscreenIdentity(_ f:CityAsterionSourceFrame,run captured:CityStageRun,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{throw Failure.staleRun}
        return try stage.sw205OffscreenIdentity(f,resourceOwner:resourceOwner)
    }
}
#endif
'''
p.write_text(s)
assert {p.name for p in out.iterdir()}<=set(files)
merged={n:(out/n).read_bytes() if (out/n).exists() else b for n,b in files.items()}
assert merged['CityAsterionSceneMetal.swift']==files['CityAsterionSceneMetal.swift']
print('SW205_PRIVATE_METAL_OVERLAY_PASS',digest(merged),'changed='+','.join(n for n,b in merged.items() if b!=files[n]),'rendererUnchanged=true productSelectorUnchanged=true')
