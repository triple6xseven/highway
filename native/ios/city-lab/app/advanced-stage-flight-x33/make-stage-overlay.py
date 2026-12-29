"""Generate X33 only in a fresh disposable Stage file; never alter app or Stage."""
from pathlib import Path
import hashlib, argparse, difflib, subprocess, sys, tempfile
HERE=Path(__file__).resolve().parent
STAGE=HERE.parent.parent/'stage/CityPracticeStage.swift'
X31=HERE.parent/'stage-composed-source-binding/make-stage-overlay.py'
STAGE_SHA='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
X31_SHA='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540'
FLAGS='HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);p.add_argument('--diff',type=Path);p.add_argument('--source-only',action='store_true');a=p.parse_args()
 if sha(STAGE)!=STAGE_SHA:raise ValueError('tracked Stage drift')
 if a.out.exists() or a.out.resolve()==STAGE.resolve() or (a.diff and a.diff.exists()):raise ValueError('fresh disposable overlay/diff only')
 with tempfile.TemporaryDirectory(prefix='x33-stage-overlay-') as d:
  old=Path(d)/'X31Stage.swift'
  subprocess.run([sys.executable,str(X31),str(old)],check=True)
  if sha(old)!=X31_SHA:raise ValueError('X31 disposable overlay drift')
  source=old.read_text()
 def replace(old,new):
  nonlocal source
  if source.count(old)!=1:raise ValueError('Stage seam drift: '+old)
  source=source.replace(old,new,1)
 def guarded(body):return '#if '+FLAGS+'\n'+body+'\n        #endif'
 # Completion values remain backward-source-compatible. Driver timestamps
 # are optional evidence, not a new identity, clock or terminal authority.
 replace('    let status:CityStageCommandStatus\n    var id:UUID {identity.id}',"""    let status:CityStageCommandStatus
    /// Actual completed GPU command interval in milliseconds only. This
    /// is not CPU wall time, callback cadence, presented time or isolated
    /// world-layer timing. An upload also has no drawable/frame authority.
    let gpuMilliseconds:Double?
    init(identity:CityStageCommandIdentity,status:CityStageCommandStatus,gpuStartTime:Double?=nil,gpuEndTime:Double?=nil) {
        self.identity=identity;self.status=status
        if status == .completed,let start=gpuStartTime,let end=gpuEndTime,
           start.isFinite,end.isFinite,start>0,end>start {
            let milliseconds=(end-start)*1000
            gpuMilliseconds=milliseconds.isFinite && milliseconds>0 ? milliseconds:nil
        }else{gpuMilliseconds=nil}
    }
    var id:UUID {identity.id}""")
 replace('    private var acceptingFrame=false\n','    private var acceptingFrame=false\n    '+guarded('    private var x33ViewOwners:AdvancedViewOwners?\n    private var x33ViewBlocked=false,x33OpeningBinding=false')+'\n')
 replace('epoch=UUID();revokeComposedFrame()','epoch=UUID();revokeComposedFrame()\n        '+guarded('        x33InvalidateView()'))
 replace('    private func dropChasePresentation() {\n        revokeComposedFrame()','    private func dropChasePresentation() {\n        revokeComposedFrame()\n        '+guarded('        if x33ViewOwners != nil{x33DropView()}'))
 replace('retireComposedBinding()\n        _=try session.retire(lease:session.lease)','retireComposedBinding()\n        '+guarded('        x33DropView()')+'\n        _=try session.retire(lease:session.lease)')
 replace('session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial)','session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial)\n        '+guarded('        x33ViewBlocked=false'))
 replace('clearEpoch();retireComposedBinding();phase = .retired;visualWindow=nil','clearEpoch();retireComposedBinding()\n        '+guarded('        x33DropView()')+'\n        phase = .retired;visualWindow=nil')
 replace('        let id=UUID(),owner=ObjectIdentifier(session),lease=session.lease','        '+guarded('        guard x33ViewOwners==nil || x33OpeningBinding else{return nil}')+'\n        let id=UUID(),owner=ObjectIdentifier(session),lease=session.lease')
 source+=(HERE/'StageAdvancedSource.swift.txt').read_text()+(HERE/'StageFlightCustody.swift.txt').read_text()
 if not a.source_only:
  # Replace actual private metal owner slots, keep the same existing flight.
  source=metal_overlay(source)
 a.out.write_text(source)
 if a.diff:
  rel='native/ios/city-lab/stage/CityPracticeStage.swift'
  a.diff.write_text(''.join(difflib.unified_diff(STAGE.read_text().splitlines(True),source.splitlines(True),fromfile='a/'+rel,tofile='b/'+rel)))
 print('X33 disposable Stage overlay SHA',sha(a.out))

def metal_overlay(source):
 def rep(old,new,count=1):
  nonlocal source
  if source.count(old)!=count:raise ValueError('Metal seam drift: '+old)
  source=source.replace(old,new)
 rep('    private struct VehicleMetalOwners {','    private struct LegacyVehicleMetalOwners {')
 rep('    private var vehicleMetal:VehicleMetalOwners?',"""    @MainActor private enum VehicleMetalOwners {
        case legacy(LegacyVehicleMetalOwners)
        #if """+FLAGS+"""
        case advanced(AdvancedMetalOwners)
        #endif
        var identity:UUID {switch self {
            case .legacy(let owner):return owner.identity
            #if """+FLAGS+"""
            case .advanced(let owner):return owner.identity
            #endif
        }}
    }
    private enum FlightRetention {
        case none
        #if """+FLAGS+"""
        case advancedUpload(CityStageAdvancedQualificationFrame)
        case advancedDraw(AdvancedFlightPayload)
        #endif
    }
    private var vehicleMetal:VehicleMetalOwners?""")
 rep('                let receipt=MetalCompletion(identity:key,status:status)',"""                let receipt:MetalCompletion
                #if targetEnvironment(simulator)
                // Simulator evidence must not become phone GPU timings.
                receipt=MetalCompletion(identity:key,status:status)
                #else
                if status == .completed {
                    // Read only from this exact completed driver command;
                    // zero/unavailable/invalid values remain nil. Never
                    // read GPU endpoints for a failed or nonterminal event.
                    receipt=MetalCompletion(identity:key,status:status,gpuStartTime:exact.gpuStartTime,gpuEndTime:exact.gpuEndTime)
                }else{receipt=MetalCompletion(identity:key,status:status)}
                #endif""")
 rep('        private let latch:CityStageTerminalLatch','        private let custody:CityStageFlightCustody<VehicleMetalOwners,FlightRetention>\n        private var latch:CityStageTerminalLatch {custody.latch}')
 rep('        private var retained:VehicleMetalOwners?','        var terminal:CityStageCommandCompletion? {latch.terminal}')
 rep('init(identity:CityStageCommandIdentity,command:MTLCommandBuffer,owners:VehicleMetalOwners) {\n            self.identity=identity;self.command=command;retained=owners;latch=CityStageTerminalLatch(identity)',
     'init(identity:CityStageCommandIdentity,command:MTLCommandBuffer,owners:VehicleMetalOwners,retention:FlightRetention) {\n            self.identity=identity;self.command=command;custody=CityStageFlightCustody(identity:identity,owners:owners,frame:retention)')
 rep('            guard let terminal=latch.terminal else{return false}\n            command=nil;retained=nil','            guard let terminal=custody.releaseIfTerminal() else{return false}\n            command=nil')
 rep('            guard pending.releaseIfTerminal() else{throw CityStageError.gpuBusy}\n            pendingMetal=nil',
     '            guard pending.releaseIfTerminal() else{throw CityStageError.gpuBusy}\n            pendingMetal=nil\n            #if '+FLAGS+'\n            if let exact=pending.terminal{x33ObserveUploadTerminal(exact)}\n            #endif')
 rep('drawable:CAMetalDrawable?=nil,completion:@escaping @Sendable (MetalCompletion)->Void,','retention:FlightRetention = .none,drawable:CAMetalDrawable?=nil,completion:@escaping @Sendable (MetalCompletion)->Void,')
 rep('MetalFlight(identity:identity,command:command,owners:owner)','MetalFlight(identity:identity,command:command,owners:owner,retention:retention)')
 rep('let installed=VehicleMetalOwners(identity:UUID()','let installed=LegacyVehicleMetalOwners(identity:UUID()',2)
 rep('vehicleMetal=installed;return installed.identity','vehicleMetal = .legacy(installed);return installed.identity',2)
 rep('guard let installed=vehicleMetal else','guard case .legacy(let installed)?=vehicleMetal else',4)
 rep('target:(VehicleMetalOwners)throws->ChaseTarget','target:(LegacyVehicleMetalOwners)throws->ChaseTarget')
 rep('submissionIdentity(installed,','submissionIdentity(.legacy(installed),',4)
 rep('commitMetal(command,owner:installed,','commitMetal(command,owner:.legacy(installed),',4)
 return source+(HERE/'StageAdvancedMetal.swift.txt').read_text()
if __name__=='__main__':main()
