#!/usr/bin/env python3
from pathlib import Path
from hashlib import sha256
import sys
HERE=Path(__file__).resolve().parent
FRAME=HERE.parent
out=Path(sys.argv[1])
def pinned(p,w):
 b=p.read_bytes();assert sha256(b).hexdigest()==w,p;return b
def replace(s,a,b):
 assert s.count(a)==1,a;return s.replace(a,b)
x43=FRAME/'helios-product-glow-stage-x43'
pinned(x43/'make-glow-overlay.py','afd6b4f09da364524006f3c336afd7c7dc9d26ef849375d36f065ff9fe98224d')
# X43 already appended the actual accepted frame callback to exact X41.
# Carry the actual X41's already-computed source material words in this
# disposable test receipt, never oracle words or a second display clock.
p=out/'CityHeliosProductVisualAdmission.swift';s=p.read_text()
s=replace(s,'        let terrainRows,facadeRanges,skylineRows,palmRows:Int','        fileprivate let x44StreetMaterial:[SIMD4<Float>]\n        let terrainRows,facadeRanges,skylineRows,palmRows:Int')
s=replace(s,'frame:actual,readout:before,terrainRows:', 'frame:actual,readout:before,x44StreetMaterial:vectors,terrainRows:')
s+='''
#if HIGHWAY_X44_STREET_STAGE_HOST_ONLY
@MainActor extension CityHeliosProductVisualAdmission {
    func x44WithCurrentFrameForQualification<T>(_ r:Receipt,_ body:(CityAdvancedChaseFrame,[SIMD4<Float>])throws->T)throws->T? {
        try x43WithCurrentFrameForQualification(r){try body($0,r.x44StreetMaterial)}
    }
}
#endif
'''
p.write_text(s)
# Preserve X43 current-frame and transaction test code. Observe the actual
# receipt before it is consumed; on Apple replace only the 3 separate
# probe-neighbor samples with the actual X44 street+X42 glow shared pass.
p=x43/'HostGlowStageChecks.swift';s=pinned(p,'de567699616f3b4478f3c0da8357a21a75915bb859ed8125ebccca4bd0c51742').decode()
s=replace(s,'sourceOwner:CityHeliosProductVisualAdmission,trace:String,tick:Int)', 'sourceOwner:CityHeliosProductVisualAdmission,trace:String,tick:Int,streetAudit:X44StreetScopeAudit)')
s=replace(s,'        try rejects(.duplicate){_=try o.prepare(actual)}\n        #if canImport(Metal)','        try rejects(.duplicate){_=try o.prepare(actual)}\n        try streetAudit.check(actual,sourceOwner:sourceOwner,glow:r,glowOwner:o,trace:trace,tick:tick)\n        #if canImport(Metal)')
s=replace(s,'            try apple.check(r,owner:o)','            try streetAudit.appleCheck(r,glowOwner:o,pack:pack)')
# Original X43 Apple stand-alone verifier still independently executes its
# own 3 samples. Avoid duplicate GPU resource allocation in this new graph.
s=replace(s,'        try apple.finish()','        // X44 actual shared street samples are checked by streetAudit.finish().')
s=replace(s,'    #if canImport(Metal)\n    private let apple:X43AppleRelativeGlowAudit\n    #endif','')
s=replace(s,'        #if canImport(Metal)\n        apple=try X43AppleRelativeGlowAudit(root:glowRoot,pack:pack)\n        #endif','')
(out/'HostGlowStageChecks.swift').write_text(s)
p=out/'RuntimeChecks.swift';s=p.read_text()
s=replace(s,'a.count==20','a.count==22')
s=replace(s,'        var comparisons=ErrorCounts(),complete=0,total=0','''        let x44audit=try X44StreetScopeAudit(root:URL(fileURLWithPath:a[20]),composed:URL(fileURLWithPath:a[11]),west:URL(fileURLWithPath:a[16]),witness:try bytes(a[21]),source:x41witness)
        var comparisons=ErrorCounts(),complete=0,total=0''')
s=replace(s,'trace:trace.name,tick:0)','trace:trace.name,tick:0,streetAudit:x44audit)')
s=replace(s,'trace:trace.name,tick:actual.snapshot.ticks)','trace:trace.name,tick:actual.snapshot.ticks,streetAudit:x44audit)')
s=replace(s,'        try x43audit.finish()','        try x43audit.finish()\n        try x44audit.finish()')
p.write_text(s)
