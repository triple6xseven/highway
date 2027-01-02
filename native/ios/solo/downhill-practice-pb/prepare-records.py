#!/usr/bin/env python3
"""Private composition into existing native Stage; no alternate runtime or activation."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==442 and H(C(files))=='bd38ff13ace805a932e50d6d9e40ef4b19f4609a8510389577f0d963edebdce4'
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
p=base/'CanyonModeStageController.swift';s=p.read_text()
s=exact(s,'        var initialPracticeRide: GroundedRideSnapshot?, initialPracticePose: GroundedRidePose?','''        var initialPracticeRide: GroundedRideSnapshot?, initialPracticePose: GroundedRidePose?
        #if HIGHWAY_NATIVE_PRACTICE_PB
        var localPB:NativePracticePBOwner?,pbEpoch=UUID(),pendingPB:NativeSoloPassReceipt?,pbStatus:String?
        #endif''')
s=exact(s,'    private var slot: ResourceSlot?','''    private var slot: ResourceSlot?
    #if HIGHWAY_NATIVE_PRACTICE_PB
    private lazy var localRecordStore:NativeSoloRecordStore? = {
        guard let directory=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        return NativeSoloRecordStore(directory:directory)
    }()
    private var localRecordBoard:NativeSoloRecordBoardController?
    private func armPB(_ current:ResourceSlot,_ binding:ZxcSportTouchBinding){
        current.pbEpoch=UUID();current.pendingPB=nil;current.pbStatus=nil
        current.localPB=try? .init(route:binding.practiceRoute,initial:binding.snapshot.ride)
    }
    private func invalidatePB(_ current:ResourceSlot){
        current.localPB?.invalidate();current.pbEpoch=UUID();current.pendingPB=nil
    }
    private func observePB(_ current:ResourceSlot,_ snapshot:GroundedRideSnapshot,_ pose:GroundedRidePose){
        guard var owner=current.localPB else{return}
        do {if let r=try owner.observe(route:pose.practiceRoute,committed:snapshot){current.pendingPB=r}}
        catch {current.pendingPB=nil}
        current.localPB=owner
    }
    private func finishPB(_ current:ResourceSlot,run:NativeStageRun,binding:ZxcSportTouchBinding,lease:GroundedFrameLease){
        guard let receipt=current.pendingPB else{return};current.pendingPB=nil
        let epoch=current.pbEpoch
        guard let store=localRecordStore,slot===current,scheduledRun==run,coordinator.accepts(run),binding.frameLease==lease,current.localPB?.finish==receipt else{return}
        do {
            let saved=try store.finish(receipt,nickname:"Driver",film:nil,isCurrentLocalRun:{[weak self,weak current,weak binding] in
                guard let self,let current,let binding else{return false}
                return self.slot===current && self.scheduledRun==run && self.coordinator.accepts(run) && binding.frameLease==lease && current.pbEpoch==epoch && current.localPB?.finish==receipt
            })
            current.pbStatus=saved.personalBests.isEmpty ? "Lap complete · local PB unchanged":"Local PB saved · "+saved.personalBests.map(\\.rawValue).joined(separator:" + ")
        }catch{current.pbStatus="Local record not saved"}
    }
    private func closeLocalRecords(){localRecordBoard?.close();localRecordBoard=nil}
    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    private func openLocalRecords(){
        guard !closing,originalPause != nil,localRecordBoard==nil,actualLifecycle.practiceFocused,let current=slot,let binding=current.binding,binding.snapshot.phase != .driving,let store=localRecordStore else{return}
        do {
            let key=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:binding.practiceRoute.index,division:.standard),snapshot=try store.pass(key)
            originalPause?.overlay.accessibilityElementsHidden=true
            localRecordBoard=try NativeSoloRecordBoardController.attach(to:self,content:.pass(key:key,snapshot:snapshot),isCurrent:{[weak self,weak current,weak binding] in
                guard let self,let current,let binding else{return false}
                return !self.closing && self.slot===current && self.originalPause != nil && self.actualLifecycle.practiceFocused && binding.snapshot.phase != .driving
            },didClose:{[weak self] in self?.localRecordBoard=nil;self?.originalPause?.overlay.accessibilityElementsHidden=false})
        }catch{originalPause?.overlay.accessibilityElementsHidden=false;originalPause?.logStatus("Local records unavailable")}
    }
    #endif
    #endif''')
s=exact(s,'        lifecycle=actual\n        // Revoke before any effects','''        lifecycle=actual
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if prior.practiceFocused && !actual.practiceFocused {if let current=slot{invalidatePB(current)};closeLocalRecords()}
        #endif
        // Revoke before any effects''')
s=exact(s,'                candidate.initialPracticeRide=initial.ride;candidate.initialPracticePose=initial.pose','''                candidate.initialPracticeRide=initial.ride;candidate.initialPracticePose=initial.pose
                #if HIGHWAY_NATIVE_PRACTICE_PB
                armPB(candidate,binding)
                #endif''')
s=exact(s,'        current.retirement=ticket\n        stopScheduler(current)','''        current.retirement=ticket
        #if HIGHWAY_NATIVE_PRACTICE_PB
        invalidatePB(current);closeLocalRecords()
        #endif
        stopScheduler(current)''')
s=exact(s,'            guard let self,let audioLease=self.audioLease else{return}\n            self.driveAudio?.sample(NativeDriveAudioProjection.downhill(snapshot,pose:pose),lease:audioLease)\n        })','''            guard let self else{return}
            #if HIGHWAY_NATIVE_PRACTICE_PB
            if self.slot===current,self.scheduledRun==run,self.coordinator.accepts(run),binding.frameLease==lease {self.observePB(current,snapshot,pose)}
            #endif
            guard let audioLease=self.audioLease else{return}
            self.driveAudio?.sample(NativeDriveAudioProjection.downhill(snapshot,pose:pose),lease:audioLease)
        })
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if frame.state.phase == .driving && frame.disposition != .ignored {finishPB(current,run:run,binding:binding,lease:lease)}
        else if frame.state.phase == .terminal || frame.state.phase == .interrupted || frame.disposition == .ignored {invalidatePB(current)}
        #endif''')
s=exact(s,'        let oldLease=binding.frameLease\n        var success=false','''        let oldLease=binding.frameLease
        #if HIGHWAY_NATIVE_PRACTICE_PB
        invalidatePB(current)
        #endif
        var success=false''')
s=exact(s,'        let newLease=binding.frameLease\n        let freshLease','''        #if HIGHWAY_NATIVE_PRACTICE_PB
        if freshGrid {armPB(current,binding)}
        #endif
        let newLease=binding.frameLease
        let freshLease''')
s=exact(s,'        let time=lastDecisecond>=0 ? String(format:"%d:%02d.%d",lastDecisecond/600,lastDecisecond/10%60,lastDecisecond%10):nil\n        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION','''        let time=lastDecisecond>=0 ? String(format:"%d:%02d.%d",lastDecisecond/600,lastDecisecond/10%60,lastDecisecond%10):nil
        var localStatus=run ? "":p.message
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if let current=slot,let score=current.localPB?.presentation {
            if let stored=current.pbStatus{localStatus=stored}
            else if run && score.phase == .running {localStatus="Drift \\(score.score) pts"}
        }
        #endif
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION''')
s=exact(s,'status:run ? "":p.message,canMap:false,canRecover:false))','status:localStatus,canMap:false,canRecover:false))')
s=exact(s,'status:run ? "":p.message,canMap:false,canRecover:false)','status:localStatus,canMap:false,canRecover:false)')
s=exact(s,'        originalPause=NativeOriginalStagePause(in:view,settings:nil','''        #if HIGHWAY_NATIVE_PRACTICE_PB
        let recordAction:(()->Void)? = slot?.binding == nil ? nil : {[weak self] in self?.openLocalRecords()}
        #else
        let recordAction:(()->Void)?=nil
        #endif
        originalPause=NativeOriginalStagePause(in:view,settings:nil''')
s=exact(s,'},copy:{[weak self] in self?.copyUnifiedPracticeLog();self?.refreshOriginalChrome()},appliedRide:applied)','},copy:{[weak self] in self?.copyUnifiedPracticeLog();self?.refreshOriginalChrome()},appliedRide:applied,localRecords:recordAction)')
s=exact(s,'    private func closeOriginalPause(){\n        originalPause?.remove();','''    private func closeOriginalPause(){
        #if HIGHWAY_NATIVE_PRACTICE_PB
        closeLocalRecords()
        #endif
        originalPause?.remove();''')
# Invalidate only the actually admitted render failure (old generation cannot
# revoke the current record epoch).
s=exact(s,'            diagnosticEvent(.liveRendererFailed);checkpointDiagnostics(force:true)','            #if HIGHWAY_NATIVE_PRACTICE_PB\n            invalidatePB(current);closeLocalRecords()\n            #endif\n            diagnosticEvent(.liveRendererFailed);checkpointDiagnostics(force:true)')
s=exact(s,'            diagnosticEvent(.frozenRendererFailed);checkpointDiagnostics(force:true)','            #if HIGHWAY_NATIVE_PRACTICE_PB\n            invalidatePB(current);closeLocalRecords()\n            #endif\n            diagnosticEvent(.frozenRendererFailed);checkpointDiagnostics(force:true)')
# Common pause view gains only an optional real callback; all unchanged callers
# default to nil. Existing card layout/other City actions remain untouched.
c=(base/'NativeOriginalStageChrome.swift').read_text();c=exact(c,'    private let record:(()->Void)?,copy:(()->Void)?,send:(()->Void)?','    private let record:(()->Void)?,copy:(()->Void)?,send:(()->Void)?,localRecords:(()->Void)?')
c=exact(c,'send:(()->Void)?=nil,appliedRide:NativeRideAppliedPresentation?=nil){','send:(()->Void)?=nil,appliedRide:NativeRideAppliedPresentation?=nil,localRecords:(()->Void)?=nil){')
c=exact(c,'self.record=record;self.copy=copy;self.send=send','self.record=record;self.copy=copy;self.send=send;self.localRecords=localRecords')
c=exact(c,'        if tab == .help,let send {','''        if tab == .drive,let localRecords=guarded(localRecords) {
            let b=NativeOriginalDriveStyle.button("Local records")
            b.accessibilityIdentifier="original.pause.localRecords";b.addAction(UIAction{_ in localRecords()},for:.touchUpInside)
            groups.append(NativeOriginalOptionsCard.section("",[b]))
        }
        if tab == .help,let send {''')
changes={'CanyonModeStageController.swift':s,'NativeOriginalStageChrome.swift':c,'NativePracticePBOwner.swift':(here/'NativePracticePBOwner.swift').read_text()}
out.mkdir()
for p in base.iterdir():(out/p.name).write_bytes(p.read_bytes())
for n,s in changes.items():(out/n).write_text(s)
new={p.name:H(p.read_bytes())for p in out.glob('*.swift')};assert len(new)==443 and {n for n in set(new)|set(files) if new.get(n)!=files.get(n)}==set(changes)
print('NATIVE_PRACTICE_PB_STAGE_GRAPH',H(C(new)),len(new),sorted(changes),'productActivation=false')
