#!/usr/bin/env python3
"""Private direct HUD button overlay, exact qualified camera/core leaves unchanged."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(r)==len(list(base.iterdir()))==460 and H(C(r))=='25bd609e5e105f80758aaa28fda36cb835516a808e29f4f539f344521f4a4520'
def edit(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
def src(n):return (base/n).read_text()
out.mkdir()
def emit(n,s):(out/n).write_text(s)
n='NativeOriginalStageHUDGeometry.swift';s=src(n)
s=edit(s,'unifiedToolReservation:Bool=false)->Self?', 'unifiedToolReservation:Bool=false,camera:Bool=false)->Self?')
s=edit(s,'let gap:CGFloat=8,toolW:CGFloat=recover ? 96:44','let gap:CGFloat=8,count=(recover ? 2:1)+(camera ? 1:0)\n        let toolW=CGFloat(44*count+8*(count-1))')
s=edit(s,'let reservation:CGFloat=unifiedToolReservation ? 96:toolW','let reservation=max(toolW,unifiedToolReservation ? 96:toolW)')
emit(n,s)
n='NativeOriginalStageChrome.swift';s=src(n)
s=edit(s,'    private let recover:UIButton?','    private let recover:UIButton?\n    private let camera:UIButton?\n    private var cameraAvailable=false')
s=edit(s,'recover:(()->Void)?,menu:@escaping()->Void){','recover:(()->Void)?,menu:@escaping()->Void,camera:(()->Void)?=nil){')
s=edit(s,'        self.recover=recover.map{ _ in UIButton(type:.system) }','        self.recover=recover.map{ _ in UIButton(type:.system) };self.camera=camera.map{_ in UIButton(type:.system)}')
s=edit(s,'func round(_ b:UIButton,icon:S.Glyph,label:String,action:@escaping()->Void){','func round(_ b:UIButton,image:UIImage?,label:String,action:@escaping()->Void){')
s=edit(s,'b.setImage(S.glyph(icon,stroke:S.ink),for:.normal);','b.setImage(image,for:.normal);')
s=edit(s,'round(b,icon:.recover,label:"Recover car",action:recover);','round(b,image:S.glyph(.recover,stroke:S.ink),label:"Recover car",action:recover);')
s=edit(s,'        round(self.menu,icon:.pause,label:"Pause",action:menu)','''        if let camera,let b=self.camera {
            let icon=UIImage(systemName:"camera")
            round(b,image:icon,label:"Camera"){[weak self,weak b] in
                guard let self,let b,!self.retired,!self.tools.isHidden,!b.isHidden,b.isEnabled else{return};camera()
            }
            b.tintColor=S.ink;b.accessibilityIdentifier="original.hud.camera";b.accessibilityHint="Opens the paused driving camera choices"
            if icon==nil {b.setTitle("Cam",for:.normal);b.setTitleColor(S.ink,for:.normal);b.titleLabel?.font=S.font(12)}
            b.isHidden=true;b.isEnabled=false;tools.addArrangedSubview(b)
        }
        round(self.menu,image:S.glyph(.pause,stroke:S.ink),label:"Pause",action:menu)''')
s=edit(s,'        guard let g=NativeOriginalStageHUDGeometry.make(safe:safe,map:hasMap,recover:recover != nil,viewport:root.bounds,thumbPreferences:thumbPreferences,unifiedToolReservation:uniform)else{','''        let full=NativeOriginalStageHUDGeometry.make(safe:safe,map:hasMap,recover:recover != nil,viewport:root.bounds,thumbPreferences:thumbPreferences,unifiedToolReservation:uniform,camera:camera != nil)
        // If a genuinely tiny safe area cannot certify three tools, retain the
        // previous certified driving layout and the real Camera tab in Pause.
        camera?.isHidden=full==nil;syncCamera()
        let fallback=camera != nil && full==nil ? NativeOriginalStageHUDGeometry.make(safe:safe,map:hasMap,recover:recover != nil,viewport:root.bounds,thumbPreferences:thumbPreferences,unifiedToolReservation:uniform):nil
        guard let g=full ?? fallback else{''')
s=edit(s,'    func setAccessibilityHidden(_ hidden:Bool){','''    func setCameraAvailable(_ value:Bool){cameraAvailable=value;syncCamera()}
    private func syncCamera(){if let camera {let enabled=cameraAvailable && !camera.isHidden && !retired;camera.isEnabled=enabled;camera.alpha=enabled ? 1:0.45}}
    func setAccessibilityHidden(_ hidden:Bool){''')
s=edit(s,'cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil){','cityCamera:(selected:()->String,enabled:()->Bool,choose:(String)->Bool)?=nil,initialTab:NativeOriginalOptionsCard.Tab = .drive){')
s=edit(s,'        self.cityCamera=cityCamera;self.settings=settings;self.appliedRide=appliedRide','        self.tab=initialTab;self.cityCamera=cityCamera;self.settings=settings;self.appliedRide=appliedRide')
emit(n,s)
n='CityAsterionProductController.swift';s=src(n)
s=edit(s,'        originalChrome=NativeOriginalStageChrome(in:view,title:"City",interfaceScale:preferences.interfaceScale,thumbPreferences:preferences.thumbPreferences,map:{[weak self] in self?.openMap()},recover:{[weak self] in self?.recoverPosition()},menu:{[weak self] in self?.openOriginalPause()})','''        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let shortcut:(()->Void)? = {[weak self] in self?.openOriginalPause(initialTab:.camera)}
        #else
        let shortcut:(()->Void)?=nil
        #endif
        originalChrome=NativeOriginalStageChrome(in:view,title:"City",interfaceScale:preferences.interfaceScale,thumbPreferences:preferences.thumbPreferences,map:{[weak self] in self?.openMap()},recover:{[weak self] in self?.recoverPosition()},menu:{[weak self] in self?.openOriginalPause()},camera:shortcut)''')
s=edit(s,'    private func openOriginalPause(){\n        guard actualFocus,!closing,mapAdmission.ticket==nil,mapOverlay==nil,originalPause==nil else{return}','''    #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
    private var canOpenCameraMenu:Bool {
        guard actualFocus,attached,layout != nil,mapAdmission.ticket==nil,mapOverlay==nil,originalPause==nil,let session else{return false}
        if session.activeRun != nil {return session.readout.phase == .running}
        if case .paused = session.readout.phase{return session.readout.phase != .paused(.materialUnavailable)}
        return false
    }
    #endif
    private func openOriginalPause(initialTab:NativeOriginalOptionsCard.Tab = .drive){
        guard actualFocus,!closing,mapAdmission.ticket==nil,mapOverlay==nil,originalPause==nil else{return}
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        if initialTab == .camera,!canOpenCameraMenu{return}
        #endif''')
s=edit(s,'appliedRide:applied,cityCamera:camera)','appliedRide:applied,cityCamera:camera,initialTab:initialTab)')
s=edit(s,'        originalPause?.update(canResume:play.isEnabled,canRestart:reset.isEnabled,resumeTitle:requiresStock ? "Stock":"Resume",status:notice,recording:diagnostics.recording)','''        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        originalChrome?.setCameraAvailable(canOpenCameraMenu)
        #endif
        originalPause?.update(canResume:play.isEnabled,canRestart:reset.isEnabled,resumeTitle:requiresStock ? "Stock":"Resume",status:notice,recording:diagnostics.recording)''')
emit(n,s)
a={p.name:H(p.read_bytes())for p in out.glob('*.swift')};assert len(a)==3 and all(r[k]!=v for k,v in a.items()) and {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==r
print(json.dumps({'base':H(C(r)),'candidate':H(C(r|a)),'overlayLeaves':a,'unchangedCameraRenderer':{n:r[n]for n in ('CityAdvancedChaseCamera.swift','CityAdvancedSkyGeometry.swift','CityChaseCamera.swift','CityPracticeStage.swift','CitySkylineSelection.swift')},'productActivation':False},sort_keys=True))
