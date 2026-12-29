#!/usr/bin/env python3
"""Actual unified settings child with only consumed preferences."""
import hashlib,sys,re
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={'UnifiedNativeModeApplication.swift': '58ca2e302ef8a58c9693a445bb1d5e399d467a026f4e7f2f40eafb180cd5631b', 'NativeSoloMenuController.swift': '9ca1d03ac16b3f2041343f8c2446b8727998a64c33fdbc41c7ce7c5b8f01b12c', 'NativeSoloSettingsPanel.swift': '0507ec75049d85c3e1649ff4f67e84ecd4d58b3e400a39c5f72c8b0637a32786'}
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a[:120])
 return s.replace(a,b,1)
def app(s):
 s=change(s,'    private let driveAudio=NativeDriveAudioOwner()', '''    private let driveAudio=NativeDriveAudioOwner()
    private var settingsAdmission=NativeSoloSettingsAdmission()
    private var settingsPanel:NativeSoloSettingsPanel?
    private var preferences=NativeSoloAppliedPreferences.factory
    private lazy var settingsStore:NativeSoloSettingsStore? = {
        guard let directory=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        return NativeSoloSettingsStore(directory:directory,reducedMotion:UIAccessibility.isReduceMotionEnabled)
    }()''')
 s=change(s,'    private var catalogEligible:Bool {','    private var catalogEligible:Bool {settingsAdmission.active==nil && menuAttachmentEligible}\n    private var menuAttachmentEligible:Bool {')
 s=change(s,'let controller=NativeSoloMenuController(gate:soloGate)','''let controller=NativeSoloMenuController(gate:soloGate,requestSettings:{[weak self] snapshot in self?.openSettings(snapshot) ?? false})''')
 s=change(s,'    private func revokeCatalog(){menuPublication.revoke();catalogMenu?.invalidateOwnerPresentation()}','''    private func revokeCatalog(){menuPublication.revoke();catalogMenu?.invalidateOwnerPresentation()}
    private func reloadSettings(){
        // No create/write on launch. A corrupt or future record remains
        // intact; use only the explicit factory display/audio fallback.
        do {
            guard let settingsStore else{throw NativeSoloSettings.Fault.scope}
            preferences=NativeSoloAppliedPreferences(try settingsStore.read().settings)
            catalogMenu?.settingsReadFailed=false
        } catch {preferences = .factory;catalogMenu?.settingsReadFailed=true}
        catalogMenu?.configureInterface(preferences)
    }
    private func openSettings(_ snapshot:NativeSoloLaunchSnapshot)->Bool {
        let eligible=catalogEligible
        let exact=menuPublication.current(eligible:eligible,owner:owner)==snapshot
        guard let menu=catalogMenu, let settingsStore,
              let token=settingsAdmission.begin(eligible:eligible,exactSnapshot:exact) else{return false}
        revokeCatalog();menu.setSettingsCovered(true)
        do {
            settingsPanel=try NativeSoloSettingsPanel.open(in:menu,store:settingsStore,isCurrent:{[weak self] in
                guard let self else{return false};return self.settingsAdmission.accepts(token,eligible:self.menuAttachmentEligible)
            },finish:{[weak self] _ in
                guard let self,self.settingsAdmission.end(token) else{return}
                self.settingsPanel=nil;self.catalogMenu?.setSettingsCovered(false);self.publishCatalog()
            },refuse:{_ in })
            return true
        } catch {
            _=settingsAdmission.end(token);menu.setSettingsCovered(false)
            // The caller still owns its button callback. Republish only
            // after it has returned, under a brand-new menu generation.
            Task { @MainActor [weak self] in self?.publishCatalog() }
            return false
        }
    }
    private func revokeSettings(){
        settingsAdmission.revoke();settingsPanel?.retire();settingsPanel=nil
        catalogMenu?.setSettingsCovered(false)
    }''')
 s=change(s,'        let fresh=menuPublication.publish(eligible:true,owner:owner)','        reloadSettings()\n        let fresh=menuPublication.publish(eligible:true,owner:owner)')
 s=change(s,'if phase != .active {driveAudio.stopAll();revokeCatalog()}','if phase != .active {driveAudio.stopAll();revokeSettings();revokeCatalog()}')
 s=change(s,'closeCompletion=completion;driveAudio.stopAll();menuPublication.retire()','closeCompletion=completion;driveAudio.stopAll();revokeSettings();settingsAdmission.retire();menuPublication.retire()')
 s=change(s,'canyon.driveAudio=driveAudio;','canyon.driveAudio=preferences.permitsAudio(driveAudio);')
 s=change(s,'city.driveAudio=driveAudio','city.driveAudio=preferences.permitsAudio(driveAudio)')
 return s
def menu(s):
 s=change(s,'    private let gate:NativeSoloLaunchGate','''    private let gate:NativeSoloLaunchGate
    private var interface=NativeSoloAppliedPreferences.factory
    var settingsReadFailed=false
    func configureInterface(_ value:NativeSoloAppliedPreferences){
        interface=value
        if isViewLoaded {applyTypography()}
    }
    func setSettingsCovered(_ covered:Bool) {
        guard isViewLoaded else{return}
        for v in [top as UIView,scroll as UIView] {
            v.isUserInteractionEnabled = !covered;v.accessibilityElementsHidden=covered
        }
    }
    private func scaledFont(_ size:CGFloat,_ weight:UIFont.Weight,_ style:UIFont.TextStyle)->UIFont {
        UIFontMetrics(forTextStyle:style).scaledFont(for:.systemFont(ofSize:size*CGFloat(interface.scale),weight:weight))
    }
    private func applyTypography(){
        header.font=scaledFont(26,.bold,.title2)
        subhead.font=scaledFont(15,.regular,.subheadline)
        status.font=scaledFont(12,.regular,.footnote)
    }''')
 s=change(s,'        refreshOwner()\n    }','        applyTypography();refreshOwner()\n    }')
 s=change(s,'        config.contentInsets = .init(top:7,leading:9,bottom:7,trailing:9)','''        let scale=CGFloat(interface.scale)
        let titleFont=scaledFont(15,.semibold,.body),subtitleFont=scaledFont(12,.regular,.caption1)
        config.titleTextAttributesTransformer=UIConfigurationTextAttributesTransformer { incoming in
            var attributes=incoming;attributes.font=titleFont;return attributes
        }
        config.subtitleTextAttributesTransformer=UIConfigurationTextAttributesTransformer { incoming in
            var attributes=incoming;attributes.font=subtitleFont;return attributes
        }
        config.contentInsets = .init(top:7*scale,leading:9*scale,bottom:7*scale,trailing:9*scale)''')
 s=change(s,'        status.isHidden=false','''        if settingsReadFailed {status.text=(status.text ?? "")+" Settings file unavailable; factory UI/audio used without overwriting it."}
        status.isHidden=false''')
 return s
def panel(s):
 s=change(s,'        header("Settings · Solo")','        header("Settings · Native Lab")')
 start=s.index('        status.text="Preferences apply only')
 end=s.index('        let old=epoch,draft=session.draft\n        let cancel=',start)
 s=s[:start]+'''        status.text="These two settings are connected to the native menu and the next drive. Other settings are not yet available."
        stack.addArrangedSubview(status)
        header("View")
        choice("Menu interface & text",id:"interface",values:NativeSoloSettings.interfaceChoices,selected:s.interfaceScale,label:{"\\($0)%"}){$0.interfaceScale=$1}
        header("Sound")
        toggle("Vehicle sound effects",id:"vehicleEffects",selected:s.effects){$0.effects=$1}
        header("Not yet available")
        let unavailable=UILabel();unavailable.numberOfLines=0;unavailable.font = .preferredFont(forTextStyle:.footnote)
        unavailable.text="Driving HUD scale, camera/lens, graphics, handling, control layouts and music are not activated by this build."
        stack.addArrangedSubview(unavailable)
'''+s[end:]
 s=change(s,'action("Save preferences",id:"solo.settings.save")','action("Apply settings",id:"solo.settings.save")')
 return s
def transform(files):
 if len(files)!=283:raise ValueError('exact 283-source graph required')
 final=dict(files)
 for name,fn in [('UnifiedNativeModeApplication.swift',app),('NativeSoloMenuController.swift',menu),('NativeSoloSettingsPanel.swift',panel)]:
  if hashlib.sha256(files[name]).hexdigest()!=PINS[name]:raise ValueError('wrong source '+name)
  final[name]=fn(files[name].decode()).encode()
 name='NativeSoloSettingsAdmission.swift'
 if name in final:raise ValueError('competing settings owner')
 final[name]=(HERE/name).read_bytes()
 if len(final)!=284 or [n for n,b in final.items() if re.search(rb'(?m)^@main\b',b)]!=['UnifiedNativeModeApplication.swift']:raise ValueError('one app entry required')
 return final
if __name__=='__main__':
 source,out=map(Path,sys.argv[1:]);assert not out.exists()
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
 final=transform(files);out.mkdir()
 for n,b in final.items():(out/n).write_bytes(b)
 print('ASHLEY_NATIVE_SETTINGS_GRAPH_PASS inputs=284 actualOwners=3 added=1')
