#!/usr/bin/env python3
"""Private composition, no shared file writes; camera must be chosen in the paused stage, before a fresh source run."""
from pathlib import Path
import hashlib,json,sys
base,camera,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(files)==460 and H(C(files))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
def precise(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
out.mkdir()
def emit(n,s): (out/n).write_text(s)
def src(n): return (base/n).read_text()
a=(camera/'CityAdvancedChaseCamera.swift').read_text();assert H(a.encode())=='6b76c42656d41694e56a81f0509d97932b781999c31e93f2bb963d2d2f6c76cd'
a=precise(a,'    let fov,near,far,aspect:Double','    let fov,near,far,aspect:Double\n    let drivingMode:CityChaseMode?')
# Keep the old internal memberwise call shape for established negative fixtures.
a=precise(a,'    let planes:[[Double]]\n    var glProjection', '''    let planes:[[Double]]
    init(eye:SIMD3<Double>,target:SIMD3<Double>,fov:Double,near:Double,far:Double,aspect:Double,
         drivingMode:CityChaseMode?=nil,view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],planes:[[Double]]) {
        self.eye=eye;self.target=target;self.fov=fov;self.near=near;self.far=far;self.aspect=aspect
        self.drivingMode=drivingMode;self.view=view;self.projection=projection;self.clip=clip;self.planes=planes
    }
    var glProjection''')

a=precise(a,'targetX:Double=0.5,horizon:Double=0.5)throws->Self','targetX:Double=0.5,horizon:Double=0.5,drivingMode:CityChaseMode?=nil)throws->Self')
a=precise(a,'fov:fov,near:near,far:far,aspect:aspect,view:view','fov:fov,near:near,far:far,aspect:aspect,drivingMode:drivingMode,view:view')
a=precise(a,'fov:portrait ? 64:(close ? 53:framing.verticalFOV),aspect:aspect)','fov:portrait ? 64:(close ? 53:framing.verticalFOV),aspect:aspect,drivingMode:mode)')
a,garage=a.split('extension CityAdvancedChaseMath {',1);a=precise(a,'fov:portrait ? 64:53,aspect:aspect)','fov:portrait ? 64:53,aspect:aspect,drivingMode:mode)')+'extension CityAdvancedChaseMath {'+garage
emit('CityAdvancedChaseCamera.swift',a);emit('CityChaseCamera.swift',(camera/'CityChaseCamera.swift').read_text())
for n,key in [('CityAdvancedSkyGeometry.swift','i'),('CitySkylineSelection.swift','input')]:
    a=src(n)
    old=f'let fov=Double({key}.width)/Double({key}.height)<1 ? 64:NativeRideChaseProfile.cityCommon.verticalFOV'
    new=f'''#if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let close=v.drivingMode == .stockReducedCloseNoOptics
        guard close || v.drivingMode == .stockReducedNoOptics else{{throw {'CityAdvancedSkyError.invalidSource' if key=='i' else 'CitySkylineError.invalidQuery'}}}
        let fov=Double({key}.width)/Double({key}.height)<1 ? 64:(close ? 53:NativeRideChaseProfile.cityCommon.verticalFOV)
        #else
        {old}
        #endif'''
    a=precise(a,old,new);emit(n,a)
a=src('CityPracticeStage.swift')
a=precise(a,'        let sceneScope:CityAsterionSceneScope\n        var receipt:CityAsterionSourceFrame?', '        let sceneScope:CityAsterionSceneScope\n        let drivingMode:CityChaseMode\n        var receipt:CityAsterionSourceFrame?')
a=precise(a,'sceneScope:CityAsterionSceneScope,qualifiedShelters:Bool=false)throws{\n            self.run=run;','sceneScope:CityAsterionSceneScope,qualifiedShelters:Bool=false,drivingMode:CityChaseMode = .stockReducedNoOptics)throws{\n            self.drivingMode=drivingMode;self.run=run;')
a=precise(a,'let f=try camera.sample(displaySeconds:dt,resetView:!started,width:width,height:height,reach:305.76,\n                    poseRun:poseRun','let f=try camera.sample(displaySeconds:dt,resetView:!started,width:width,height:height,reach:305.76,\n                    mode:drivingMode,poseRun:poseRun')
old='crestSupport:CityCrestVisualSupport?=nil)throws->Bool{'
# Exactly the two real Asterion interfaces, not the unrelated old X43 open method.
for start in ('func openAsterionSource(run request:','func openAsterionSource(run:'):
    i=a.index(start);j=a.index(old,i)
    a=a[:j]+a[j:].replace(old,'crestSupport:CityCrestVisualSupport?=nil,drivingMode:CityChaseMode = .stockReducedNoOptics)throws->Bool{',1)
a=precise(a,'        heliosX43Offered=true\n        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:obstacles)\n        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease,crestSupport:crestSupport)\n        guard let physical=recoveryResources','        try CityAdvancedChaseMath.validate(dt:0,width:986,height:455,reach:305.76,mode:drivingMode)\n        heliosX43Offered=true\n        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:obstacles)\n        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease,crestSupport:crestSupport)\n        guard let physical=recoveryResources')
a=precise(a,'sceneScope:sceneScope,qualifiedShelters:damage)\n        #if HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE','sceneScope:sceneScope,qualifiedShelters:damage,drivingMode:drivingMode)\n        #if HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE')
a=precise(a,'return try stage.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:population,crestSupport:crestSupport)','return try stage.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:population,crestSupport:crestSupport,drivingMode:drivingMode)')
emit('CityPracticeStage.swift',a)
a=src('NativeOriginalStageChrome.swift')
a=precise(a,'    private let liveCamera:NativeOriginalDrivingCamera?','    private let liveCamera:NativeOriginalDrivingCamera?\n    private let cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?\n    private var lastCityCameraEnabled:Bool?')
a=precise(a,'localRecords:(()->Void)?=nil){\n        self.settings=settings;self.appliedRide=appliedRide','localRecords:(()->Void)?=nil,cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil){\n        self.cityCamera=cityCamera;self.settings=settings;self.appliedRide=appliedRide')
a=precise(a,'        if tab == .drive,let localRecords=guarded(localRecords) {','''        if tab == .camera,let cityCamera {
            let enabled=cityCamera.enabled();lastCityCameraEnabled=enabled
            let row=NativeOriginalOptionsCard.choices(["Chase","Close"],selected:cityCamera.selected(),enabled:enabled){[weak self] choice in
                guard let self,!self.disposed,self.contentEpoch==exact,self.tab == .camera,cityCamera.enabled(),cityCamera.choose(choice) else{return}
                self.rebuild()
            }
            row.accessibilityIdentifier="original.pause.cityCamera"
            groups=[NativeOriginalOptionsCard.section("City driving camera",[row],hint:"Applies on Resume. The car stays paused until the new first frame is presented.")]
        }
        if tab == .drive,let localRecords=guarded(localRecords) {''')
a=precise(a,'        overlay.showStatus(status)\n        let title=recording', '        overlay.showStatus(status)\n        if tab == .camera,let cityCamera,lastCityCameraEnabled != cityCamera.enabled(){rebuild()}\n        let title=recording')
emit('NativeOriginalStageChrome.swift',a)
a=src('CityAsterionProductController.swift')
a=precise(a,'    private var originalPause:NativeOriginalStagePause?','    private var originalPause:NativeOriginalStagePause?\n    private var cityDrivingMode:CityChaseMode = .stockReducedNoOptics')
a=precise(a,'        originalChrome?.setAccessibilityHidden(true);controls.accessibilityElementsHidden=true','''        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let camera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)? = (
            selected:{[weak self] in self?.cityDrivingMode == .stockReducedCloseNoOptics ? "Close":"Chase"},
            enabled:{[weak self] in self?.canStart == true},
            choose:{[weak self] choice in
                guard let self,self.originalPause != nil,self.canStart else{return false}
                switch choice {
                case "Chase":self.cityDrivingMode = .stockReducedNoOptics
                case "Close":self.cityDrivingMode = .stockReducedCloseNoOptics
                default:return false
                }
                self.notice="Camera selected for Resume";self.refresh();return true
            })
        #else
        let camera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil
        #endif
        originalChrome?.setAccessibilityHidden(true);controls.accessibilityElementsHidden=true''')
a=precise(a,'send:{[weak self] in self?.sendReport()},appliedRide:applied)','send:{[weak self] in self?.sendReport()},appliedRide:applied,cityCamera:camera)')
a=precise(a,'            guard proof.begin(run,tick:session.readout.snapshot.ticks,owner:gpuID),','''            #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            let mount=cityDrivingMode
            #else
            let mount=CityChaseMode.stockReducedNoOptics
            #endif
            guard proof.begin(run,tick:session.readout.snapshot.ticks,owner:gpuID),''')
a=precise(a,'population:resources.population,crestSupport:resources.crestSupport)else{throw CityHeliosRenderFailureX43.scope}','population:resources.population,crestSupport:resources.crestSupport,drivingMode:mount)else{throw CityHeliosRenderFailureX43.scope}')
# A stopped run deliberately retains an outstanding terminal command.
# Once the exact matched completion drains it, re-evaluate the open pause UI.
a=precise(a,'        else if isViewLoaded,layout==nil{view.setNeedsLayout();refresh()}\n    }\n    private func presented','        else if isViewLoaded,layout==nil{view.setNeedsLayout();refresh()}\n        else if result.matched,session?.activeRun==nil{refresh()}\n    }\n    private func presented')

emit('CityAsterionProductController.swift',a)
assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==files
print(json.dumps({'base':H(C(files)),'privateLeaves':{p.name:H(p.read_bytes()) for p in out.glob('*.swift')},'productActivation':False},sort_keys=True))
