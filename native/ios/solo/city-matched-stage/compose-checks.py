"""Preserve actual old39/41 route tests and append only matched-cache/asset evidence."""
from pathlib import Path
import hashlib,sys
here=Path(__file__).resolve().parent;source,out=map(Path,sys.argv[1:]);raw=source.read_bytes();assert hashlib.sha256(raw).hexdigest()=='5d1bb9bb3c304f196121ce38c655a30c1b51fba94fd71f51c0e3eb1f0071284e'
s=raw.decode()
def edit(a,b,count=1):
 global s
 assert s.count(a)==count,(a[:120],s.count(a));s=s.replace(a,b,count)
a='            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)\n'
assert s.count(a)==2
s=s.replace(a,a+'''            let cacheAudit=MatchedStageAudit(enabled:isNew,route:"EAST172",archiveCount:domain.tileIDs.count,session:session)
            _=cacheAudit.checkpoint(session)
''',1)
# The remaining occurrence is South (the existing first occurrence is now followed by audit).
i=s.index(a,s.index(a)+len(a));s=s[:i]+a+'''            let cacheAudit=MatchedStageAudit(enabled:isNew,route:"SW205",archiveCount:domain.tileIDs.count,session:session)
            _=cacheAudit.checkpoint(session)
'''+s[i+len(a):]
edit('            let baseline=need(session.advance(at:1000,run:run),"baseline");require(baseline.committed==0,"baseline advanced")','            let baseline=need(session.advance(at:1000,run:run),"baseline");require(baseline.committed==0,"baseline advanced")\n            _=cacheAudit.checkpoint(session)',2)
edit('                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"real Stage callback")','                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"real Stage callback")\n                _=cacheAudit.checkpoint(session)',2)
edit('                require(!session.presentationAvailable,"source packet cannot fake display")','                require(!session.presentationAvailable,"source packet cannot fake display")\n                cacheAudit.unchanged(session)',2)
edit('                    observeCount+=1','                    observeCount+=1;cacheAudit.unchanged(session)',2)
edit('                let recovered=try session.recover(run:run)','                cacheAudit.unchanged(session)\n                let recovered=try session.recover(run:run)\n                cacheAudit.unchanged(session)',2)
edit('            try session.retire()','            cacheAudit.finish(session)\n            try session.retire();cacheAudit.retired(session)',2)
edit('        precondition(a.count==4,"resource root, exact East172 tape, exact SW205 tape")','        precondition(a.count==5 || (a.count==6 && a[5]=="--negative-only"),"resource root, exact East172 tape, exact SW205 tape, isolated negative scratch")')
edit('        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:p,domain:domain,streamDigest:stream,digest:digest)','''        if a.count==6{
            try MatchedStageAssetNegatives.run(root:root,work:URL(fileURLWithPath:a[4],isDirectory:true),a:legacy.stageAssets,eastTape:URL(fileURLWithPath:a[2]),stream:stream,digest:digest)
            return
        }
        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:p,domain:domain,streamDigest:stream,digest:digest)''')
edit('        let handlers=normal.handlers()!;precondition(normal.confirmAttachment(true));normal.setFocused(true);normal.certifyLayout(true)','''        let normalAudit=MatchedStageAudit(enabled:true,route:"initial-selected",archiveCount:41,session:normal)
        _=normalAudit.checkpoint(normal)
        let handlers=normal.handlers()!;precondition(normal.confirmAttachment(true));normal.setFocused(true);normal.certifyLayout(true)''')
edit('        try normal.retire()','        normalAudit.unchanged(normal);normalAudit.finish(normal)\n        try normal.retire();normalAudit.retired(normal)')
edit('        print("SCOPE41_BOTH_STAGE_HOST_PASS actualSelectedFactory=true originalEastAndSouth=true old39Atomic=true new41=true physicalDevice=false")','''        print("SCOPE41_BOTH_STAGE_HOST_PASS actualSelectedFactory=true originalEastAndSouth=true old39Atomic=true new41=true physicalDevice=false")
        try MatchedStageAssetNegatives.run(root:root,work:URL(fileURLWithPath:a[4],isDirectory:true),a:legacy.stageAssets,eastTape:URL(fileURLWithPath:a[2]),stream:stream,digest:digest)''')
out.write_text(s+'\n'+(here/'StageAudit.swift.txt').read_text()+'\n'+(here/'StageAssetNegatives.swift.txt').read_text())
