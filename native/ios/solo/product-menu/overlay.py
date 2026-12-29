#!/usr/bin/env python3
"""Attach the original catalogue to the one real Native Lab coordinator."""
import hashlib,re,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={'UnifiedNativeModeApplication.swift':'2722abdb22795a53aedbd0370e20699207987116225439352486757b34b0a8bc',
      'NativeSoloMenuController.swift':'6a2c63785bd10539ce57062eb1f5e411b44b8dab47f26eb2a0824212427b53f6',
      'NativeStageModeCoordinator.swift':'2ae3b40931a3eef2ee54ff1b78ca4de6c64af4af1d1fb6ca605b439ef04f850e',
      'CanyonModeStageController.swift':'07626ffcf8441cc1f92b815aa84f3a55f6b2688936815c340feedeccdca1158f'}
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a[:120])
 return s.replace(a,b,1)
def menu(s):
 s=change(s,'    private let gate:NativeSoloLaunchGate','''    private let gate:NativeSoloLaunchGate
    var onOwnerAttached:(()->Void)?''')
 s=change(s,'    override func viewDidLayoutSubviews(){','''    override func viewDidAppear(_ animated:Bool){
        super.viewDidAppear(animated);onOwnerAttached?()
    }
    override func viewDidLayoutSubviews(){''')
 s=change(s,'    func refreshOwner(){shown=gate.present();message="";if isViewLoaded{render()}}','''    func refreshOwner(resetToHome:Bool=false){
        if resetToHome {page = .home}
        shown=gate.present();message=""
        if isViewLoaded {render();if resetToHome {scroll.setContentOffset(.zero,animated:false)}}
    }''')
 s=change(s,'if page == .home {subhead.text="Free Roam · "+(subhead.text ?? "Solo")}','if page == .home {subhead.text="Native Lab · "+(subhead.text ?? "Solo")}')
 return s
def app(s):
 s=change(s,'    private let menu:UnifiedNativeModeMenu','''    private let menu:UnifiedNativeModeMenu
    private var catalogMenu:NativeSoloMenuController?
    private var menuPublication:NativeSoloEditionMenuPublication
    private lazy var soloGate=NativeSoloLaunchGate(owner:menuPublication.ownerID,currentSnapshot:{[weak self] in
        guard let self else{return nil}
        let eligible=self.catalogEligible
        return self.menuPublication.current(eligible:eligible,owner:self.owner)
    },admit:{[weak self] request in self?.admitCatalog(request) ?? .refused})''')
 s=change(s,'self.window=window;build=identity;menu=UnifiedNativeModeMenu(build:identity)\n        menu.select={[weak self] mode in self?.choose(mode)};menu.retryAction={[weak self] in self?.retry()}','''self.window=window;build=identity;menu=UnifiedNativeModeMenu(build:identity)
        menuPublication=NativeSoloEditionMenuPublication(build:identity)
        // Static fallback owns only the old-owner cleanup retry. Gameplay
        // selection belongs exclusively to the real catalogue publication.
        menu.retryAction={[weak self] in self?.retry()}''')
 s=change(s,'''    private func showMenu(){
        window.rootViewController=menu
        menu.status(build==nil ? "Exact build identity missing; modes unavailable":"Choose an offline native mode. City is a bounded preview.",choose:build != nil && focused && owner.phase == .menu,retry:false)
    }
    private func waiting(_ text:String,retry:Bool=false){window.rootViewController=menu;menu.status(text,choose:false,retry:retry)}''','''    private var catalogEligible:Bool {
        guard focused,build != nil,owner.phase == .menu,owner.heldLease==nil,!owner.closeRequested,slot==nil,
              let catalogMenu,window.rootViewController===catalogMenu,!window.isHidden,catalogMenu.viewIfLoaded?.window===window else{return false}
        return true
    }
    private func ensureCatalog()->NativeSoloMenuController {
        if let catalogMenu{return catalogMenu}
        let controller=NativeSoloMenuController(gate:soloGate)
        controller.onOwnerAttached={[weak self] in self?.publishCatalog()}
        catalogMenu=controller;return controller
    }
    private func revokeCatalog(){menuPublication.revoke();catalogMenu?.invalidateOwnerPresentation()}
    private func publishCatalog(){
        guard catalogEligible,let catalogMenu else{return}
        let fresh=menuPublication.publish(eligible:true,owner:owner)
        guard menuPublication.current(eligible:true,owner:owner) != nil else{
            waiting("Native menu qualification unavailable");return
        }
        catalogMenu.refreshOwner(resetToHome:fresh)
    }
    private func admitCatalog(_ request:NativeSoloLaunchRequest)->NativeSoloLaunchGate.Disposition {
        let eligible=catalogEligible
        let effects=menuPublication.admit(request,eligible:eligible,owner:owner)
        guard !effects.isEmpty else {
            revokeCatalog()
            Task { @MainActor [weak self] in self?.publishCatalog() }
            return .refused
        }
        revokeCatalog();apply(effects);return .acceptedForPreparation
    }
    private func showMenu(){
        guard build != nil,focused,owner.phase == .menu,!owner.closeRequested,slot==nil else {
            revokeCatalog();window.rootViewController=menu
            menu.status(build==nil ? "Exact build identity missing; modes unavailable":"Waiting for active native menu",choose:false,retry:false);return
        }
        let catalog=ensureCatalog()
        if window.rootViewController !== catalog {revokeCatalog();window.rootViewController=catalog}
        // UIKit attachment may arrive after the root assignment. In that
        // case viewDidAppear publishes only when the actual window agrees.
        publishCatalog()
    }
    private func waiting(_ text:String,retry:Bool=false){revokeCatalog();window.rootViewController=menu;menu.status(text,choose:false,retry:retry)}''')
 s=change(s,'if phase != .active {driveAudio.stopAll()}','if phase != .active {driveAudio.stopAll();revokeCatalog()}')
 s=change(s,'    private func choose(_ mode:NativeEditionMode){guard focused,build != nil,slot==nil else{return};apply(owner.choose(mode))}\n','')
 s=change(s,'private func retry(){guard focused else{return};apply(owner.retryRetirement())}','private func retry(){guard focused,window.rootViewController===menu else{return};apply(owner.retryRetirement())}')
 s=change(s,'guard closeCompletion==nil else{return};closeCompletion=completion;driveAudio.stopAll()','guard closeCompletion==nil else{return};closeCompletion=completion;driveAudio.stopAll();menuPublication.retire();catalogMenu?.retireOwner()')
 s=change(s,'let canyon=StageController();canyon.driveAudio=driveAudio;canyon.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=canyon', '''let canyon=StageController()
                    // The original catalogue promised exact offline Canyon
                    // Practice, NOT the old default Recorded preview.
                    guard canyon.configureInitialSoloPractice()else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                    canyon.driveAudio=driveAudio;canyon.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=canyon''')
 return s

def stage_coordinator(s):
 return change(s,'    func start()->[NativeStageEffect] {', '''    /// One pre-start intent from the real Unified menu. Nothing is
    /// prepared or played here; the existing start/Resume handles resources.
    func configureInitialRestrictedPractice()->Bool {
        guard !started,!closeRequested,resource.generation==nil,admission == .qualifiedRestrictedZxcSport,
              selected == .recordedPreview else{return false}
        selected = .zxcSportPractice;return true
    }
    func start()->[NativeStageEffect] {''')

def canyon(s):
 s=change(s,'    private let coordinator=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)', '''    private let coordinator=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
    /// Call only from the actual outer menu before the view creates resources.
    func configureInitialSoloPractice()->Bool {
        guard !isViewLoaded,!closing,slot==nil else{return false}
        return coordinator.configureInitialRestrictedPractice()
    }''')
 return change(s,'catch { preparationNote="Bundled native scene unavailable.";settle(candidate,.failed(.invalidScene));return }', '''catch { preparationNote="Bundled native scene unavailable.";settle(candidate,.failed(.invalidScene));return }
        if generation.mode == .zxcSportPractice && !NativeSoloCanyonPracticeAsset.matches(asset) {
            preparationNote="Exact Midnight Touge practice asset unavailable."
            settle(candidate,.failed(.invalidScene));return
        }''')

def transform(files):
 need=len(files)==282
 if not need:raise ValueError('exact 282-source graph required')
 for name,want in PINS.items():
  if hashlib.sha256(files[name]).hexdigest()!=want:raise ValueError('wrong source '+name)
 final=dict(files)
 final['UnifiedNativeModeApplication.swift']=app(files['UnifiedNativeModeApplication.swift'].decode()).encode()
 final['NativeSoloMenuController.swift']=menu(files['NativeSoloMenuController.swift'].decode()).encode()
 final['NativeStageModeCoordinator.swift']=stage_coordinator(files['NativeStageModeCoordinator.swift'].decode()).encode()
 final['CanyonModeStageController.swift']=canyon(files['CanyonModeStageController.swift'].decode()).encode()
 name='NativeSoloEditionMenuPublication.swift';p=HERE/name
 if name in final or p.is_symlink():raise ValueError('competing menu owner')
 final[name]=p.read_bytes()
 if len(final)!=283 or [n for n,b in final.items() if re.search(rb'(?m)^@main\b',b)]!=['UnifiedNativeModeApplication.swift']:raise ValueError('one app entry required')
 return final
if __name__=='__main__':
 src,out=map(lambda x:Path(x).absolute(),sys.argv[1:]);assert not out.exists() and not out.is_symlink()
 files={p.name:p.read_bytes() for p in src.iterdir() if p.is_file() and not p.is_symlink()};final=transform(files);out.mkdir()
 for n,b in final.items():(out/n).write_bytes(b)
 print('ASHLEY_NATIVE_MENU_GRAPH_PASS inputs=283 changedOwners=4 added=1 appEntries=1')
