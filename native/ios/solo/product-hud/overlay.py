#!/usr/bin/env python3
"""Bind a persisted scale to the existing native HUDs before Stage setup."""
import hashlib,re,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={'UnifiedNativeModeApplication.swift': '2f6daf6c537d9be28a094f2d0b9a049d74878e502c844f7adb8a57a6713b8fa4', 'NativeSoloSettingsPanel.swift': '192b45781c4354afa60accf85a6e0b4086bf43eebb023a61e5a1716e4ac947f6', 'CityModeStageController.swift': 'e47af7f196bb5f65f54983b940caf01a595630a1f86c591b1a2fcd7ff8502b61', 'CanyonModeStageController.swift': '8c4d727fc0e2b600087200a859e6c06fe7d3f81c9574f826fd59b71ecf01dc99', 'NativeArrowTouchSurface.swift': '4cd5846acb89392fed157c2fcea25803a127c19af75afd6193716653caf10641'}
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a[:120])
 return s.replace(a,b,1)
def app(s):
 s=change(s,'canyon.driveAudio=preferences.permitsAudio(driveAudio);','canyon.configureDrivingHUDScale(preferences);canyon.driveAudio=preferences.permitsAudio(driveAudio);')
 return change(s,'let city=CityDevController();city.driveAudio=preferences.permitsAudio(driveAudio)','let city=CityDevController();city.configureDrivingHUDScale(preferences);city.driveAudio=preferences.permitsAudio(driveAudio)')
def panel(s):
 s=change(s,'Menu interface & text','Interface & text')
 s=change(s,'These two settings are connected to the native menu and the next drive. Other settings are not yet available.','Interface scale applies to the menu and next drive HUD, without changing driving controls. Sound applies to the next drive.')
 return change(s,'Driving HUD scale, camera/lens, graphics, handling, control layouts and music','Camera/lens, graphics, handling, control layouts and music')
def city(s):
 s=change(s,'    var driveAudio:NativeDriveAudioOwner?','''    var driveAudio:NativeDriveAudioOwner?
    private var drivingHUDScale=NativeDrivingHUDScale.factory
    func configureDrivingHUDScale(_ preferences:NativeSoloAppliedPreferences) {
        guard !isViewLoaded,!closing else{return}
        drivingHUDScale=NativeDrivingHUDScale(preferences)
    }''')
 s=change(s,'hud.spacing = 4','hud.spacing = drivingHUDScale.cityGap')
 s=change(s,'ofSize: 10, weight: .medium','ofSize: drivingHUDScale.size(10), weight: .medium')
 s=change(s,'for (button,width) in [(garageButton,CGFloat(54)),(play,CGFloat(52)),(reset,CGFloat(54)),(recordLog,CGFloat(56)),(copyLog,CGFloat(70)),(homeModes,CGFloat(54))] {','for (button,width) in zip([garageButton,play,reset,recordLog,copyLog,homeModes],drivingHUDScale.cityButtonWidths) {')
 s=change(s,'UIFont.systemFont(ofSize:12,weight:.semibold)','UIFont.systemFont(ofSize:drivingHUDScale.size(12),weight:.semibold)')
 s=change(s,'hud.heightAnchor.constraint(equalToConstant: CityDevHUDMetrics.height)','hud.heightAnchor.constraint(equalToConstant: drivingHUDScale.cityHeight)')
 # At 80% floor for six targets + measured label; 100 is exactly 458.
 s=change(s,'hud.widthAnchor.constraint(equalToConstant:CityDevHUDMetrics.width)','hud.widthAnchor.constraint(equalToConstant:max(drivingHUDScale.cityWidth,drivingHUDScale.cityMinimumWidth))')
 s=change(s,'            adapter = candidate','            candidate.controls.configureDrivingHUDScale(drivingHUDScale)\n            adapter = candidate')
 return change(s,'            heliosControls=surface','            surface.configureDrivingHUDScale(drivingHUDScale)\n            heliosControls=surface')
def canyon(s):
 # Only the actual restricted build controller. Keep legacy non-restricted
 # Stage unmodified byte for byte; the source graph still parses both flags.
 a,b=s.split('\n#else\nprivate final class StageController:',1)
 a=change(a,'    var driveAudio:NativeDriveAudioOwner?','''    var driveAudio:NativeDriveAudioOwner?
    private var drivingHUDScale=NativeDrivingHUDScale.factory
    func configureDrivingHUDScale(_ preferences:NativeSoloAppliedPreferences) {
        guard !isViewLoaded,!closing,slot==nil else{return}
        drivingHUDScale=NativeDrivingHUDScale(preferences)
    }''')
 a=change(a,'let controls=NativeArrowTouchSurface(frame:.zero);candidate.controls=controls','let controls=NativeArrowTouchSurface(frame:.zero);controls.configureDrivingHUDScale(drivingHUDScale);candidate.controls=controls')
 a=change(a,'headingWidth?.constant=ceil(max(route.intrinsicContentSize.width,vehicle.intrinsicContentSize.width))+22','headingWidth?.constant=ceil(max(route.intrinsicContentSize.width,vehicle.intrinsicContentSize.width))+drivingHUDScale.size(22)')
 a=change(a,'c.contentInsets=NSDirectionalEdgeInsets(top:6,leading:14,bottom:6,trailing:14)','''c.contentInsets=NSDirectionalEdgeInsets(top:drivingHUDScale.size(6),leading:drivingHUDScale.size(14),bottom:drivingHUDScale.size(6),trailing:drivingHUDScale.size(14))
        if drivingHUDScale.percent != 100 {
            let font=UIFont.systemFont(ofSize:drivingHUDScale.size(15),weight:.semibold)
            c.titleTextAttributesTransformer=UIConfigurationTextAttributesTransformer { incoming in
                var attributes=incoming;attributes.font=font;return attributes
            }
        }''')
 a=change(a,'item.font = .systemFont(ofSize:size,weight:weight)','item.font = .systemFont(ofSize:drivingHUDScale.size(size),weight:weight)')
 a=change(a,'stack.axis = .vertical;stack.spacing=2','stack.axis = .vertical;stack.spacing=drivingHUDScale.size(2)')
 a=change(a,'stack.directionalLayoutMargins=NSDirectionalEdgeInsets(top:6,leading:11,bottom:6,trailing:11)','stack.directionalLayoutMargins=NSDirectionalEdgeInsets(top:drivingHUDScale.size(6),leading:drivingHUDScale.size(11),bottom:drivingHUDScale.size(6),trailing:drivingHUDScale.size(11))')
 a=change(a,'telemetry.font = .monospacedDigitSystemFont(ofSize:14,weight:.medium)','telemetry.font = .monospacedDigitSystemFont(ofSize:drivingHUDScale.size(14),weight:.medium)')
 a=change(a,'actions.axis = .horizontal;actions.spacing=8','actions.axis = .horizontal;actions.spacing=drivingHUDScale.size(8)')
 # The existing structural offsets are unchanged to preserve safe-gap
 # semantics; scale only measured plates and non-driving chrome rectangles.
 for value in [220,106,92,72,84,96]:
  a=change(a,f'widthAnchor.constraint(equalToConstant:{value})',f'widthAnchor.constraint(equalToConstant:drivingHUDScale.target({value}))')
 # 6 height constraints refer to actual buttons and badge in installChrome.
 old='heightAnchor.constraint(equalToConstant:44)'
 if a.count(old)!=6:raise ValueError('unexpected height owners '+str(a.count(old)))
 a=a.replace(old,'heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44))')
 a=change(a,']).width)+22',']).width)+drivingHUDScale.size(22)')
 return a+'\n#else\nprivate final class StageController:'+b
def surface(s):
 s=change(s,'    private func setup() {','''    // Only configure presentation before attachment. No layout or receipt
    // mutation, including on an already attached/active drive.
    func configureDrivingHUDScale(_ scale:NativeDrivingHUDScale) {
        guard binding==nil,layout==nil else{return}
        for target in buttons.values {target.configureDrivingHUDScale(scale)}
    }
    private func setup() {''')
 return change(s,'    required init?(coder: NSCoder) { return nil }\n    override func layoutSubviews() {','''    func configureDrivingHUDScale(_ scale:NativeDrivingHUDScale) {
        title.font = .systemFont(ofSize:scale.arrowFont(action),weight:.semibold)
    }
    required init?(coder: NSCoder) { return nil }
    override func layoutSubviews() {''')
def transform(files):
 if len(files)!=284:raise ValueError('exact 284-source graph required')
 final=dict(files)
 for name,fn in [('UnifiedNativeModeApplication.swift',app),('NativeSoloSettingsPanel.swift',panel),('CityModeStageController.swift',city),('CanyonModeStageController.swift',canyon),('NativeArrowTouchSurface.swift',surface)]:
  if hashlib.sha256(files[name]).hexdigest()!=PINS[name]:raise ValueError('wrong source '+name)
  final[name]=fn(files[name].decode()).encode()
 name='NativeDrivingHUDScale.swift'
 if name in final:raise ValueError('competing HUD owner')
 final[name]=(HERE/name).read_bytes()
 if len(final)!=285 or [n for n,b in final.items() if re.search(rb'(?m)^@main\b',b)]!=['UnifiedNativeModeApplication.swift']:raise ValueError('one app entry required')
 return final
if __name__=='__main__':
 source,out=map(Path,sys.argv[1:]);assert not out.exists()
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
 final=transform(files);out.mkdir()
 for n,b in final.items():(out/n).write_bytes(b)
 print('ASHLEY_DRIVING_HUD_GRAPH_PASS inputs=285 actualOwners=5 added=1')
