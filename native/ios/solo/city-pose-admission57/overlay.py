#!/usr/bin/env python3
"""One read-only pose admission redundancy fix, exact Build57; no product write."""
from pathlib import Path
import hashlib,json,sys
src,out=map(Path,sys.argv[1:]);assert not out.exists() and src.resolve() not in out.resolve().parents
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes() for p in src.iterdir()}
digest=lambda f:sha((json.dumps({n:sha(b) for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert len(files)==344 and digest(files)=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
def edit(s,a,b):assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
n='CityVehiclePose.swift';s=files[n].decode();assert sha(files[n])=='6468683c4c0a90b5f9d2e491bdeeea8c5ce5f23f69e2a626aaef51dce807d355'
s=edit(s,'''    /// Stage epoch invalidation stays caller-owned and must use its existing
''','''    /// The advanced wrapper formerly performed a complete lower read with
    /// a constant reader just to convert an already-encoding refusal to nil,
    /// then repeated the same lower validation for its real reader. Preserve
    /// that nil decision without a second lease/snapshot check, and let every
    /// error from the actual reader propagate unchanged. MainActor only; no
    /// suspension, mutable callback or state change between these two guards.
    func withAcceptedIfIdle<T>(_ frame:CityVehiclePoseFrame,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        guard !encoding else{return nil}
        return try withAccepted(frame,read)
    }
    /// Stage epoch invalidation stays caller-owned and must use its existing
''');files[n]=s.encode()
n2='CityAdvancedVehiclePoseBinding.swift';s=files[n2].decode();assert sha(files[n2])=='847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c'
s=edit(s,'''    private func matches(_ frame:Frame,run:Run)->Bool {
        guard !retired,active==run,frame.run==run,frame.owner==id,current?.id==frame.id,
              let owner=try? live(),frame.physicalOwner==ObjectIdentifier(owner),owner.snapshot==frame.pose.snapshot else{return false}
        return (try? binding.withAccepted(frame.pose){_ in true})==true
    }''','''    private func matchesOwner(_ frame:Frame,run:Run)->Bool {
        guard !retired,active==run,frame.run==run,frame.owner==id,current?.id==frame.id,
              let owner=try? live(),frame.physicalOwner==ObjectIdentifier(owner),owner.snapshot==frame.pose.snapshot else{return false}
        return true
    }
    private func matches(_ frame:Frame,run:Run)->Bool {
        guard matchesOwner(frame,run:run)else{return false}
        return (try? binding.withAccepted(frame.pose){_ in true})==true
    }''')
s=edit(s,'''        guard matches(frame,run:run)else{return nil}
        let result=try binding.withAccepted(frame.pose,read)
        return matches(frame,run:run) ? result:nil''','''        // The real lower guarded read itself performs the exact same
        // lease/generation/snapshot/paused-phase check as the old constant
        // pre-read. No intervening external callback existed before it.
        guard matchesOwner(frame,run:run)else{return nil}
        guard let result=try binding.withAcceptedIfIdle(frame.pose,read)else{return nil}
        // Unchanged complete post-read check, including the actual lower
        // owner; the synchronous reader might have changed physical state.
        return matches(frame,run:run) ? result:nil''');files[n2]=s.encode()
out.mkdir();[(out/k).write_bytes(files[k]) for k in (n,n2)]
print('POSE_ADMISSION_OVERLAY',digest(files),[(k,sha(files[k])) for k in (n,n2)],'baseOwnerAndRealLowerCheck=true fullPostCheck=true noStageRendererChanges=true')
