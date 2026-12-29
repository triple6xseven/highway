"""Actual existing native Stage/input host gate plus exact init-flight bookkeeping.
Synthetic receipts exercise bookkeeping only, not a Metal driver.
"""
from pathlib import Path
import subprocess,tempfile,sys,os
HERE=Path(__file__).resolve().parent
APP=HERE.parent
OLD=APP/'tests/verify-city-app-adapter-host.sh'
TEST=APP/'tests/CityPracticeAppHostChecks.swift'
def main():
    if len(sys.argv)!=2:raise ValueError('verified original CityPracticeAssets required')
    source=OLD.read_text()
    with tempfile.TemporaryDirectory(prefix='x33-preview-events-') as name:
        work=Path(name);over=work/'overlays'
        subprocess.run([sys.executable,str(HERE/'make-preview-app-overlays.py'),str(over)],check=True)
        s=TEST.read_text()
        anchor='        try ownerStage.retire()'
        assert s.count(anchor)==1
        s=s.replace(anchor,'''        // A real encoded initialization receipt is not a displayed frame.
        var initEvents=CityPracticeFrameEvents()
        let initKey=CityStageCommandIdentity(id:UUID(),stageID:stageID,ownerID:owner,frameEpoch:UUID(),tick:0,viewID:nil,presentationRequested:false)
        try require(initEvents.start(r1), "initial run")
        try require(!initEvents.submittedInitialization(initKey,run:r2,ownerID:owner),"foreign init run")
        try require(!initEvents.submittedInitialization(initKey,run:r1,ownerID:foreign),"foreign init owner")
        try require(!initEvents.submittedInitialization(first,run:r1,ownerID:owner),"draw cannot become init")
        try require(initEvents.submittedInitialization(initKey,run:r1,ownerID:owner),"initial flight accepted")
        try require(initEvents.pending==initKey && initEvents.retainedPresentationCount==0 && initEvents.presented(display(initKey,1))==nil,"init has no presentation authority")
        try require(!initEvents.submittedInitialization(initKey,run:r1,ownerID:owner),"one init flight")
        initEvents.stop();try require(initEvents.start(r2),"new run before terminal")
        let finished=try need(initEvents.complete(terminal(initKey)),"old upload terminal matches")
        try require(!finished.currentRun && finished.presented==nil && initEvents.pending==nil,"old upload cannot present or complete new run")
        try require(!initEvents.submittedInitialization(initKey,run:r2,ownerID:owner),"cannot resubmit old init")
        var closingInit=CityPracticeFrameEvents()
        try require(closingInit.start(r1) && closingInit.submittedInitialization(initKey,run:r1,ownerID:owner),"drain upload accepted")
        let uploadClose=UUID()
        try require(closingInit.beginClosing() && closingInit.bindClose(uploadClose),"close during actual-style init")
        try require(!closingInit.drain(drain(uploadClose,stageID,nil)) && !closingInit.drain(drain(uploadClose,stageID,terminal(first))),"wrong upload terminal cannot drain")
        try require(closingInit.drain(drain(uploadClose,stageID,terminal(initKey))),"exact old upload can drain")
        print("X33_PREVIEW_UPLOAD_BOOKKEEPING_PASS")
'''+anchor)
        test=work/'CityPracticeAppHostChecks.swift';test.write_text(s)
        source=source.replace(' -D HIGHWAY_CONTACT_SUPPORT_HOST_ONLY',' -D HIGHWAY_CONTACT_SUPPORT_HOST_ONLY -D HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW')
        source=source.replace('"$here/CityPracticeAppHostChecks.swift"','"'+str(test)+'"')
        source=source.replace('eventsSource="$app/CityPracticeFrameEvents.swift"','eventsSource="'+str(over/'CityPracticeFrameEvents.swift')+'"')
        subprocess.run(['bash','-c',source,str(OLD),sys.argv[1]],check=True)
if __name__=='__main__':main()
