"""Append disposable host-only view probes to the exact inactive X31 overlay."""
from pathlib import Path
import argparse,hashlib
HERE=Path(__file__).resolve().parent
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('x31_overlay',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    if sha(a.x31_overlay)!='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540':raise ValueError('X31 overlay identity')
    if a.out.exists():raise ValueError('fresh disposable probe required')
    source=a.x31_overlay.read_text()
    def replace(old,new):
        nonlocal source
        if source.count(old)!=1:raise ValueError('Stage seam drift: '+old)
        source=source.replace(old,new,1)
    replace('    private var acceptingFrame=false\n','''    private var acceptingFrame=false
    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
    // Actual legacy binding in vehiclePose is a NEGATIVE CONTROL only.
    // The safe advanced projection borrows exactly the same private session.
    private var x32PoseReview:CityAdvancedVehiclePoseBinding?
    private var x32PoseRun:CityAdvancedVehiclePoseBinding.Run?
    #endif
''')
    replace('epoch=UUID();revokeComposedFrame()','''epoch=UUID();revokeComposedFrame()
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
        x32InvalidateReview()
        #endif''')
    replace('retireComposedBinding()\n        _=try session.retire(lease:session.lease)','''retireComposedBinding()
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
        x32RetireReview()
        #endif
        _=try session.retire(lease:session.lease)''')
    replace('clearEpoch();retireComposedBinding();phase = .retired;visualWindow=nil','''clearEpoch();retireComposedBinding()
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
        x32RetireReview()
        #endif
        phase = .retired;visualWindow=nil''')
    source+=(HERE/'StageReviewProbe.swift.txt').read_text()
    a.out.write_text(source)
    print('X32 disposable exact host-only Stage probe',sha(a.out))
if __name__=='__main__':main()
