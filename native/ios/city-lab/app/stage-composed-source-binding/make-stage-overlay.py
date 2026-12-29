"""Generate an inactive test Stage copy and exact proposed diff. Never edits the tracked Stage."""
from pathlib import Path
import hashlib, argparse, difflib
HERE=Path(__file__).resolve().parent
STAGE=HERE.parent.parent/'stage/CityPracticeStage.swift'
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);p.add_argument('--diff',type=Path);a=p.parse_args()
    base=STAGE.read_bytes()
    if hashlib.sha256(base).hexdigest()!='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88':raise ValueError('reviewed Stage source changed')
    if a.out.resolve()==STAGE.resolve() or a.out.exists():raise ValueError('fresh disposable overlay required')
    source=base.decode()
    def replace(old,new):
        nonlocal source
        if source.count(old)!=1:raise ValueError('stage seam drift: '+old)
        source=source.replace(old,new)
    replace('    private var acceptingFrame=false\n','''    private var acceptingFrame=false
    // X31 candidate: stage owns the binding via noncyclic callbacks (permit weak Stage).
    private var composedBindingID,composedLatestID:UUID?
    private var composedInvalidate,composedRetire:(()->Void)?
''')
    replace('    private func invalidateStageFrame() {\n        epoch=UUID()','    private func invalidateStageFrame() {\n        epoch=UUID();revokeComposedFrame()')
    replace('    private func dropChasePresentation() {\n        let old=', '    private func dropChasePresentation() {\n        revokeComposedFrame()\n        let old=')
    replace('        try vehiclePose?.retire()\n        _=try session.retire(lease:session.lease)','        try vehiclePose?.retire()\n        retireComposedBinding()\n        _=try session.retire(lease:session.lease)')
    replace('        clearEpoch();phase = .retired;visualWindow=nil','        clearEpoch();retireComposedBinding();phase = .retired;visualWindow=nil')
    replace('''        try withBound(frame){_,plan in
            guard frame.reducedMotion,wallPolicy == .refuseBroadPhase,mode == .stockReducedNoOptics''','''        try withBound(frame){_,plan in
            // A new accepted Stage camera attempt supersedes any previous
            // source receipt even at the same committed physics tick.
            revokeComposedFrame()
            guard frame.reducedMotion,wallPolicy == .refuseBroadPhase,mode == .stockReducedNoOptics''')
    source+=(HERE/'StageComposedCapability.swift.txt').read_text()
    a.out.write_text(source)
    if a.diff:
        rel='native/ios/city-lab/stage/CityPracticeStage.swift'
        if a.diff.exists():raise ValueError('fresh diff file required')
        a.diff.write_text(''.join(difflib.unified_diff(base.decode().splitlines(True),source.splitlines(True),fromfile='a/'+rel,tofile='b/'+rel)))
    print('X31 disposable Stage overlay SHA',hashlib.sha256(source.encode()).hexdigest())
if __name__=='__main__':main()
