"""Independent exact inventory and generated source seam regression checks."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parents[1];IOS=HERE.parents[2];ROOT=IOS.parents[1]
M=json.loads((HERE/'SourceJoinManifest.json').read_text());generated=Path(sys.argv[1])
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert M['bundleID']=='io.github.triple6xseven.highway.nativeprototype'
assert M['sourceStampKeys']==['HighwayNativeSourceRevision','HighwaySourceRevision']
project=IOS/'HighwayNativePractice.xcodeproj/project.pbxproj'
assert sha(project)==M['trackedCanyonProjectSHA256']
for group,count in [('canyonSwift',48),('defaultMetalSources',3),('canyonResources',10)]:
    assert len(M[group])==count and len({r['path'] for r in M[group]})==count
    for r in M[group]:
        p=IOS/r['path'];assert p.is_file() and not p.is_symlink() and p.stat().st_size==r['bytes'] and sha(p)==r['sha256'],r['path']
# Confirm actual Canyon shader entry points remain available and no duplicate
# functions in the three exact source libraries. This is only source audit.
entry=[]
for r in M['defaultMetalSources']:
    entry+=re.findall(r'\b(?:vertex|fragment|kernel)\s+\w+\s+(\w+)\s*\(', (IOS/r['path']).read_text())
assert len(entry)==len(set(entry)) and {'nativeSkyVertex','nativeSkyFragment','nativeSceneVertex','nativeSceneFragment','canyonBodyVertex','canyonBodyFragment','canyonSkylineVertex','canyonSkylineFragment','zxcMaterialOpaqueVertex','zxcMaterialOpaqueFragment','zxcMaterialOpticalVertex','zxcMaterialOpticalFragment'}<=set(entry)
canyon=(generated/'CanyonModeStageController.swift').read_text();city=(generated/'CityModeStageController.swift').read_text();adapter=(generated/'preview-adapter/CityPracticeStageAdapter.swift').read_text();host=(HERE/'UnifiedNativeModeApplication.swift').read_text()
assert '@main' not in canyon and '@main' not in city and host.count('@main @MainActor')==1
assert 'let evidence=Self.finishDrain(current,receipt:receipt)' in canyon and 'if closing && fully {unifiedDrainEvidence=evidence}' in canyon
assert 'guard coordinator.isRetired,slot==nil,Self.allocationPermit==nil' in canyon and 'coordinator.retryCleanup()' in canyon
assert 'guard closing, retirementID == receipt.id, adapter?.resourcesDrained == true' in city and 'self.link==nil,self.adapter==nil,self.retirementID==nil' in city
assert 'preview==nil && !uploadReady' in adapter and 'surface.metalLayer.device==nil' in adapter
assert '[heading,badge,metrics,actions,issue,modeSelector,diagnosticsButton,homeModes,copyModeLog]' in canyon and 'occupiedHUD: [hud]' in city
assert 'localOnly:true' in canyon and 'CityX33PreviewDiagnosticUI.copy(data);unifiedReportCopied=true' in city
assert 'if self.owner.heldLease==nil {self.slot=nil}' in host and 'owner.permitsPreparation(lease)' in host
assert 'guard owner==nil else' in host and 'host.close' in host
# Root entry points remain the old applications in tracked source. New app
# is selected only by an explicit new target/flag, never implicit replacement.
assert '@main\nstruct HighwayNativeApp: App' in (IOS/'platform/HighwayNativeApp.swift').read_text()
assert '@main @MainActor final class CityDevApplication' in (IOS/'city-lab/dev-app/CityDevApplication.swift').read_text()
print('PASS exact Canyon target inputs (48 Swift, 3 Metal sources, 10 resources), default Metal function names, generated actual retirement seams, no second @main')
