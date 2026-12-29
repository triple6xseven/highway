#!/usr/bin/env python3
"""Append an exact read-only X43 projection to the disposable X41 source graph."""
from pathlib import Path
from hashlib import sha256
import sys
HERE=Path(__file__).resolve().parent
out=Path(sys.argv[1])
x41=HERE.parent/'helios-product-visual-admission-x41'
def pinned(p,d):
 raw=p.read_bytes()
 assert sha256(raw).hexdigest()==d,p
 return raw
for name,digest in [
 ('make-host-admission.py','6fa1171d9edbe3b17fbf09905f197c7b0c9a74407a4c4705ef855f579e28765c'),
 ('HostVisualChecks.swift','e0af686dc1731b9c608eda81a750e798040ee290d702f60e39308f9624ea1f5b')]:
 pinned(x41/name,digest)
raw=pinned(x41/'CityHeliosProductVisualAdmission.swift','335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
(out/'CityHeliosProductVisualAdmission.swift').write_bytes(raw+b'''
#if HIGHWAY_X43_GLOW_STAGE_HOST_ONLY
@MainActor extension CityHeliosProductVisualAdmission {
    // This accessor exists ONLY in the authenticated disposable X41 graph.
    // No resample, external camera, raw snapshot, clock or extra Stage tick.
    func x43WithCurrentFrameForQualification<T>(_ receipt:Receipt,_ body:(CityAdvancedChaseFrame)throws->T)throws->T? {
        guard try isCurrent(receipt) else{return nil}
        let result=try camera.withAccepted(receipt.frame,body)
        guard try isCurrent(receipt) else{return nil}
        return result
    }
}
#endif
''')
p=out/'RuntimeChecks.swift';s=p.read_text()
def replace(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
replace('a.count==18','a.count==20')
replace('        var comparisons=ErrorCounts(),complete=0,total=0','''        let x43audit=try X43GlowAudit(glowRoot:URL(fileURLWithPath:a[18]),witness:try bytes(a[19]),visual:x41witness)
        var comparisons=ErrorCounts(),complete=0,total=0''')
replace('            try visualAudit.check(visualReceipt,owner:visual)','''            try visualAudit.check(visualReceipt,owner:visual)
            let x43owner=try x43audit.owner(visual)
            let x43foreign=try x43audit.owner(falseTrace)
            var x43receipt=try x43audit.check(visualReceipt,owner:x43owner,sourceOwner:visual,trace:trace.name,tick:0)
            try x43audit.foreignSource(visualReceipt,owner:x43foreign)
            try x43audit.foreignReceipt(x43receipt,owner:x43foreign)''')
replace('                try visualAudit.check(nextVisual,owner:visual)','''                try visualAudit.check(nextVisual,owner:visual)
                try x43audit.stale(x43receipt,owner:x43owner)
                x43receipt=try x43audit.check(nextVisual,owner:x43owner,sourceOwner:visual,trace:trace.name,tick:count+1)''')
# The actual replay counter increments after the tick callback. Avoid
# using time or inferred counter as owner authority; use actual stage tick.
s=s.replace('tick:count+1)','tick:actual.snapshot.ticks)')
replace('            let resumed=try stage.resume()','''            try x43audit.stale(x43receipt,owner:x43owner)
            let resumed=try stage.resume()
            try x43audit.stale(x43receipt,owner:x43owner)''')
replace('            try require(stage.advance(seconds:1/120,run:resumed)==nil,"retired stage advanced")','''            try require(stage.advance(seconds:1/120,run:resumed)==nil,"retired stage advanced")
            try x43audit.stale(x43receipt,owner:x43owner)
            try x43audit.finishRoute(x43owner,x43receipt)''')
replace('        try visualAudit.finish()','''        try visualAudit.finish()
        try x43audit.finish()''')
p.write_text(s)
