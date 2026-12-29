#!/usr/bin/env python3
"""Narrow paused garage extension of the *disposable* exact X44 graph.
Never writes Agent X's checkout or original combined graph.
"""
from pathlib import Path
import hashlib,json,shutil,sys
PIN="6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55"
H={
 "CityPracticeStage.swift":"8ba39e02cab858611c19767716345fccd3b155ae498b9106ee431428b459a962",
 "CityStageComposedSourceBinding.swift":"497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e",
 "CityTrafficFullContextAuthority.swift":"66176fa2af9eee923a58e9f9facd819dc3b301ac7aab1a2cad5cb5f2cf58a051",
 "CityAdvancedChaseCamera.swift":"7ad984b8c8f23c84489231be4b0c169251c0b272eda36ab84d7cb4ea6fa37c2e",
}
HERE=Path(__file__).resolve().parent
def sha(data):return hashlib.sha256(data).hexdigest()
def change(s,a,b):
 if s.count(a)!=1:raise ValueError("unreviewed anchor: "+a[:100])
 return s.replace(a,b,1)
def stage(s):
 # Explicit visual-only lease, never a CityStageRun.
 s=change(s,'    private let stageID=UUID()','''    private let stageID=UUID()
    private var pausedGarage:CityPausedGarageScope?''')
 s=change(s,'        epoch=UUID();revokeComposedFrame()','        pausedGarage=nil;epoch=UUID();revokeComposedFrame()')
 s=change(s,'guard !acceptingFrame,case .paused = phase,phase != .paused(.materialUnavailable) else','guard !acceptingFrame,pausedGarage==nil,case .paused = phase,phase != .paused(.materialUnavailable) else')
 s=change(s,'    func restart()throws {\n        guard !acceptingFrame else','    func restart()throws {\n        guard !acceptingFrame,pausedGarage==nil else')
 s=change(s,'    private func live(_ request:CityStageRun)->Bool {phase == .running && run==request && !acceptingFrame}','''    private func live(_ request:CityStageRun)->Bool {phase == .running && run==request && !acceptingFrame}
    private var garageSourceCurrent:Bool {
        guard let scope=pausedGarage,scope.stageID==stageID,scope.epoch==epoch,
              phase == .paused(.user),run==nil,session.paused,scope.snapshot==session.snapshot
        else{return false}
        return true
    }
    private var composedPhaseCurrent:Bool {
        (phase == .running && run != nil && !session.paused) || garageSourceCurrent
    }''')
 s=change(s,'    private let current:(CityStageComposedStamp)->Bool','''    private let current:(CityStageComposedStamp)->Bool
    private let pausedRead:()->Bool''')
 s=change(s,'                     current:@escaping(CityStageComposedStamp)->Bool){','                     current:@escaping(CityStageComposedStamp)->Bool,pausedRead:@escaping()->Bool){')
 s=change(s,'self.lease=lease;self.current=current','self.lease=lease;self.current=current;self.pausedRead=pausedRead')
 s=change(s,'    func accepts(_ value:CityStageComposedStamp)->Bool {current(value)}','''    func accepts(_ value:CityStageComposedStamp)->Bool {current(value)}
    func acceptsPausedRead()->Bool {pausedRead()}''')
 s=change(s,'                    self.phase == .running && self.run != nil && !self.session.paused &&','                    self.composedPhaseCurrent &&')
 s=change(s,'                    self.session.lease==lease && self.session.snapshot==value.snapshot\n            })','''                    self.session.lease==lease && self.session.snapshot==value.snapshot
            },pausedRead:{[weak self] in
                guard let self else{return false}
                return self.composedBindingID==id && self.garageSourceCurrent
            })''')
 # Only the existing Stage-minted permit can make a paused receipt current.
 s=s.replace('guard !acceptingFrame,phase == .running,binding.bindingID==composedBindingID else{return nil}',
             'guard !acceptingFrame,composedPhaseCurrent,binding.bindingID==composedBindingID else{return nil}')
 s=change(s,'        guard phase == .running,run != nil,!session.paused,recoveryResources != nil,recoveryResources?.npcGround==nil,','        guard composedPhaseCurrent,recoveryResources != nil,recoveryResources?.npcGround==nil,')
 s=change(s,'    fileprivate let owner:UUID,run:CityStageRun\n    fileprivate let material:CityAdvancedClearMaterialFrame','''    fileprivate let owner:UUID,run:CityStageRun?
    fileprivate let garage:CityPausedGarageScope?
    fileprivate let material:CityAdvancedClearMaterialFrame''')
 s=change(s,'    private func x33SampleMaterial(_ source:AdvancedViewOwners,run request:CityStageRun,dt:Double,','''    private func x33VisualScope(_ request:CityStageRun?,garage:CityPausedGarageScope?)->Bool {
        if let request,garage==nil{return live(request)}
        guard request==nil,let garage,pausedGarage==garage,garageSourceCurrent,!acceptingFrame else{return false}
        return true
    }
    private func x33SampleMaterial(_ source:AdvancedViewOwners,run request:CityStageRun?,garage:CityPausedGarageScope?=nil,
             yaw:Double?=nil,dt:Double,''')
 s=change(s,'        guard live(request),source===x33ViewOwners else{return nil}\n        // Even a same-clock','        guard x33VisualScope(request,garage:garage),source===x33ViewOwners,(garage==nil ? yaw==nil : dt==0 && yaw != nil) else{return nil}\n        // Even a same-clock')
 s=change(s,'                reach:292.0+172.0*0.08,mode:.stockReducedNoOptics,poseRun:poseRun,','                reach:292.0+172.0*0.08,mode:.stockReducedNoOptics,poseRun:poseRun,garageYaw:yaw,')
 s=change(s,'    private func x33JoinMaterial(_ source:AdvancedViewOwners,run request:CityStageRun,','    private func x33JoinMaterial(_ source:AdvancedViewOwners,run request:CityStageRun?,garage:CityPausedGarageScope?=nil,')
 s=change(s,'        guard live(request),source===x33ViewOwners,let binding=source.binding,let admission=source.admission,','        guard x33VisualScope(request,garage:garage),source===x33ViewOwners,let binding=source.binding,let admission=source.admission,')
 s=change(s,'let candidate=try admission.prepare(frame:frame,material:receipt),live(request),source===x33ViewOwners else{return nil}','let candidate=try admission.prepare(frame:frame,material:receipt),x33VisualScope(request,garage:garage),source===x33ViewOwners else{return nil}')
 s=change(s,'return .init(owner:source.id,run:request,material:receipt,candidate:candidate)','return .init(owner:source.id,run:request,garage:garage,material:receipt,candidate:candidate)')
 s=change(s,'        guard live(frame.run),source===x33ViewOwners,frame.owner==source.id,frame.stamp.stageID==stageID,','        guard x33VisualScope(frame.run,garage:frame.garage),source===x33ViewOwners,frame.owner==source.id,frame.stamp.stageID==stageID,')
 # Existing drive submission must not offer a paused frame to the live route.
 s=change(s,'        guard let (source,active)=try x33PrepareMetal(frame)else{return nil}\n        let w=frame.camera.width,h=frame.camera.height,d=active.queue.device','''        guard frame.garage==nil else{return nil}
        return try x33SubmitDrawable(frame,layer:layer,depthTexture:depthTexture,completion:completion,presented:presented)
    }
    private func x33SubmitDrawable(_ frame:CityStageAdvancedQualificationFrame,layer:CAMetalLayer,depthTexture:MTLTexture,
          completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission? {
        guard let (source,active)=try x33PrepareMetal(frame)else{return nil}
        let w=frame.camera.width,h=frame.camera.height,d=active.queue.device''')
 # This file's private members are only accessible in this exact Stage overlay.
 return s+'\n'+(HERE/'PausedStageExtension.swiftpart').read_text()
def binder(s):
 # Unchanged constructor: only the already-installed live source may open the binding.
 s=change(s,'traffic=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:resource.terrain)','traffic=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:resource.terrain,pausedRead:authority.acceptsPausedRead)')
 s=change(s,'guard !retired,let session,!session.paused,session.lease==lease,','guard !retired,let session,(!session.paused || permit.acceptsPausedRead()),session.lease==lease,')
 return s
def traffic(s):
 s=change(s,'    private let heightField:Data','    private let heightField:Data\n    private let pausedRead:()->Bool')
 s=change(s,'init(session:CityVehicleSession,registry:CityTrafficRegistry,resource:CityTerrainVisualResource)throws {','init(session:CityVehicleSession,registry:CityTrafficRegistry,resource:CityTerrainVisualResource,pausedRead:@escaping()->Bool={false})throws {\n        self.pausedRead=pausedRead')
 s=change(s,'session.lease==lease,!session.paused else','session.lease==lease,(!session.paused || pausedRead()) else')
 return s
def camera(s):
 s=change(s,'                                   poseRun:CityAdvancedVehiclePoseBinding.Run,\n                                   pose:', '                                   poseRun:CityAdvancedVehiclePoseBinding.Run,garageYaw:Double?=nil,\n                                   pose:')
 s=change(s,'        try CityAdvancedChaseMath.validate(dt:dt,width:width,height:height,reach:reach,mode:mode)','''        try CityAdvancedChaseMath.validate(dt:dt,width:width,height:height,reach:reach,mode:mode)
        if let garageYaw {guard garageYaw.isFinite,abs(garageYaw)<=Double.pi,dt==0 else{throw CityChaseError.invalidView}}''')
 s=change(s,'                let a=try CityAdvancedChaseMath.project(world:world,x:b.x,z:b.z,bearing:actual.sceneBearing,base:actual.verticalBase,grade:p.grade,\n                     dt:dt,reset:requested.didReset,priorBoom:priorBoom,width:width,height:height,reach:reach,tick:actual.snapshot.ticks)','''                let a:CityAdvancedChaseMath.Result
                if let yaw=garageYaw {
                    a=try CityAdvancedChaseMath.garage(world:world,x:b.x,z:b.z,bearing:actual.sceneBearing+yaw,base:actual.verticalBase,width:width,height:height,reach:reach,tick:actual.snapshot.ticks)
                }else{
                    a=try CityAdvancedChaseMath.project(world:world,x:b.x,z:b.z,bearing:actual.sceneBearing,base:actual.verticalBase,grade:p.grade,
                        dt:dt,reset:requested.didReset,priorBoom:priorBoom,width:width,height:height,reach:reach,tick:actual.snapshot.ticks)
                }''')
 s=change(s,'nextPresentation+=1;current=next;previous=next;priorBoom=next.boom;needsReset=false','nextPresentation+=1;current=next;previous=next;if garageYaw==nil{priorBoom=next.boom};needsReset=false')
 return s+'\n'+(HERE/'PausedCameraExtension.swiftpart').read_text()
def main():
 combined,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
 manifest=json.loads((combined/'CombinedGraph.v1.json').read_text())
 canon=(json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n').encode()
 if sha(canon)!=PIN:raise ValueError('wrong source graph')
 source=combined/'candidate'
 expected={x['name']:x['sha256'] for x in manifest['candidate']}
 if set(p.name for p in source.iterdir())!=set(expected):raise ValueError('graph path inventory')
 for n,h in expected.items():
  p=source/n
  if p.is_symlink() or sha(p.read_bytes())!=h:raise ValueError('source drift '+n)
 if out.exists() or combined in out.parents:raise ValueError('separate new workspace required')
 out.mkdir()
 edits=dict(zip(H,(stage,binder,traffic,camera)))
 changed={}
 for n in sorted(expected):
  b=(source/n).read_bytes()
  if n in edits:
   if sha(b)!=H[n]:raise ValueError('owner drift '+n)
   b=edits[n](b.decode()).encode();changed[n]=sha(b)
  (out/n).write_bytes(b)
 print('ASHLEY_PAUSED_GARAGE_OVERLAY',json.dumps({'base':PIN,'inputs':len(expected),'changed':changed,'runtime':False},sort_keys=True))
if __name__=='__main__':main()
