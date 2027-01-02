#if canImport(UIKit) && HIGHWAY_NATIVE_UNIFIED_X34 && HIGHWAY_RESTRICTED_PRACTICE && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && (!targetEnvironment(simulator) || HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS)
import UIKit
import SwiftUI

/// A single UIKit app entry point replaces both old @main entry points
/// in this *explicit* future same-bundle build. Existing controllers remain
/// the actual window roots (no foreign overlay steals game touch targets).
#if !targetEnvironment(simulator)
@main
#endif
@MainActor final class UnifiedNativeModeApplication: UIResponder, UIApplicationDelegate {
    private var owner: UnifiedNativeModeHost?
    private weak var waiting: UnifiedNativeModeScene?

    func connect(_ scene:UnifiedNativeModeScene) {
        guard owner==nil else { waiting=scene;scene.waitForDrain();return }
        guard let window=scene.window else{return}
        let host=UnifiedNativeModeHost(window:window)
        owner=host;scene.install(host)
    }
    func disconnect(_ scene:UnifiedNativeModeScene,host:UnifiedNativeModeHost?) {
        if waiting===scene {waiting=nil}
        guard let host,owner===host else{return}
        // The retiring host/window remain strongly alive until actual lower
        // owner drain. A fresh scene receives a static menu/wait label only.
        host.close{[weak self,weak host] in
            guard let self,let host,self.owner===host else{return}
            self.owner=nil
            let next=self.waiting;self.waiting=nil
            if let next,next.window != nil {self.connect(next)}
        }
    }
}

@MainActor final class UnifiedNativeModeScene: UIResponder, UIWindowSceneDelegate {
    var window:UIWindow?
    private weak var host:UnifiedNativeModeHost?
    private weak var connectedScene:UIWindowScene?
    private var focusSignal=NativeMenuSceneFocus()
    private var deliveredFocus:UUID?
    private var activationRetry:Task<Void,Never>?
    private var app:UnifiedNativeModeApplication?{UIApplication.shared.delegate as? UnifiedNativeModeApplication}
    func scene(_ scene:UIScene,willConnectTo session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions) {
        guard let scene=scene as? UIWindowScene else{return}
        connectedScene=scene;window=UIWindow(windowScene:scene)
        NotificationCenter.default.addObserver(self,selector:#selector(sceneActivatedNotification(_:)),name:UIScene.didActivateNotification,object:scene)
        app?.connect(self)
    }
    func install(_ host:UnifiedNativeModeHost){
        self.host=host
        host.retryMenuFocus={[weak self] in
            guard let self,let window=self.window,window.isKeyWindow,
                  window.windowScene?.activationState == .foregroundActive else{return}
            self.activateCurrentScene()
        }
        host.open()
        if window?.windowScene?.activationState == .foregroundActive {activateCurrentScene()}
        else {host.scenePhase(window?.windowScene?.activationState == .background ? .background:.inactive)}
    }
    func waitForDrain(){
        let menu=UnifiedNativeModeMenu(build:nil)
        menu.status("Waiting for previous Metal owner",choose:false,retry:false)
        window?.rootViewController=menu;window?.makeKeyAndVisible()
    }
    private func activateCurrentScene(){
        activationRetry?.cancel();activationRetry=nil;deliveredFocus=nil
        let ticket=focusSignal.activate()
        reconcile(ticket,attempt:0)
    }
    private func reconcile(_ ticket:UUID,attempt:Int){
        guard focusSignal.accepts(ticket),let scene=window?.windowScene,scene===connectedScene,let host else{return}
        if focusSignal.focused(ticket,sceneActive:scene.activationState == .foregroundActive){
            activationRetry=nil;deliveredFocus=ticket;host.scenePhase(.active);return
        }
        // Never allow gameplay merely because a callback arrived early.
        host.scenePhase(scene.activationState == .background ? .background:.inactive)
        guard attempt<NativeMenuSceneFocus.retryDelaysNanoseconds.count else{activationRetry=nil;return}
        let delay=NativeMenuSceneFocus.retryDelaysNanoseconds[attempt]
        activationRetry=Task { @MainActor [weak self] in
            do{try await Task.sleep(nanoseconds:delay)}catch{return}
            guard !Task.isCancelled else{return}
            self?.reconcile(ticket,attempt:attempt+1)
        }
    }
    private func revokeFocus(_ phase:ScenePhase){
        focusSignal.revoke();activationRetry?.cancel();activationRetry=nil;deliveredFocus=nil;host?.scenePhase(phase)
    }
    func sceneDidBecomeActive(_ scene:UIScene){
        guard scene === connectedScene else{return}
        activateCurrentScene()
    }
    @objc private func sceneActivatedNotification(_ note:Notification){
        guard let scene=note.object as? UIScene,scene === connectedScene else{return}
        // UIKit's same-scene activation notification also recovers a delayed
        // delegate transition. A successful existing grant is not duplicated.
        if let deliveredFocus,focusSignal.accepts(deliveredFocus){return}
        activateCurrentScene()
    }
    func sceneWillResignActive(_ scene:UIScene){
        guard scene === connectedScene else{return}
        revokeFocus(.inactive)
    }
    func sceneDidEnterBackground(_ scene:UIScene){
        guard scene === connectedScene else{return}
        revokeFocus(.background)
    }
    func sceneDidDisconnect(_ scene:UIScene){
        guard scene === connectedScene else{return}
        NotificationCenter.default.removeObserver(self,name:UIScene.didActivateNotification,object:scene)
        revokeFocus(.inactive);app?.disconnect(self,host:host);host=nil;window=nil;connectedScene=nil
    }
}

@MainActor private final class UnifiedNativeModeMenu:UIViewController {
    private let build:NativeEditionBuild?
    private let heading=UILabel(),statusLabel=UILabel(),version=UILabel(),downhill=UIButton(type:.system),city=UIButton(type:.system),retry=UIButton(type:.system)
    var select:((NativeEditionMode)->Void)?,retryAction:(()->Void)?
    init(build:NativeEditionBuild?){self.build=build;super.init(nibName:nil,bundle:nil)}
    required init?(coder:NSCoder){return nil}
    override var supportedInterfaceOrientations:UIInterfaceOrientationMask{.landscape}
    override var prefersStatusBarHidden:Bool{true}
    override func viewDidLoad(){
        super.viewDidLoad();view.backgroundColor=UIColor(red:0.06,green:0.035,blue:0.12,alpha:1)
        heading.text="Highway Native Lab";heading.font = .systemFont(ofSize:26,weight:.bold);heading.textColor = .white
        version.text=build?.label ?? "Build identity unavailable";version.font = .monospacedSystemFont(ofSize:12,weight:.medium);version.textColor = .white
        statusLabel.font = .systemFont(ofSize:15,weight:.medium);statusLabel.textColor = .white;statusLabel.numberOfLines=2
        for label in [heading,statusLabel,version]{label.textAlignment = .center;label.adjustsFontSizeToFitWidth=true}
        for (button,title,id,action) in [(downhill,"Downhill · Canyon","native.edition.downhill",#selector(openDownhill)),(city,"City · Preview","native.edition.city",#selector(openCity)),(retry,"Retry old-owner cleanup","native.edition.retry",#selector(retryCleanup))] {
            button.setTitle(title,for:.normal);button.accessibilityIdentifier=id;button.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive=true
            button.backgroundColor=UIColor(red:0.22,green:0.12,blue:0.34,alpha:1);button.tintColor = .white;button.layer.cornerRadius=9
            button.addTarget(self,action:action,for:.touchUpInside)
        }
        let choices=UIStackView(arrangedSubviews:[downhill,city]);choices.axis = .horizontal;choices.distribution = .fillEqually;choices.spacing=12
        #if HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        heading.text="Highway Afterglow";version.isHidden=true;choices.isHidden=true
        #endif
        let content=UIStackView(arrangedSubviews:[heading,version,statusLabel,choices,retry]);content.axis = .vertical;content.spacing=10;content.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(content);let safe=view.safeAreaLayoutGuide
        let width=content.widthAnchor.constraint(equalToConstant:430);width.priority = .defaultHigh
        NSLayoutConstraint.activate([width,content.centerXAnchor.constraint(equalTo:safe.centerXAnchor),content.centerYAnchor.constraint(equalTo:safe.centerYAnchor),content.widthAnchor.constraint(lessThanOrEqualTo:safe.widthAnchor,constant:-20),content.topAnchor.constraint(greaterThanOrEqualTo:safe.topAnchor,constant:4),content.bottomAnchor.constraint(lessThanOrEqualTo:safe.bottomAnchor,constant:-4)])
    }
    func status(_ text:String,choose:Bool,retry canRetry:Bool,retryTitle:String="Retry old-owner cleanup"){
        loadViewIfNeeded();statusLabel.text=text;statusLabel.accessibilityIdentifier="native.edition.status"
        downhill.isEnabled=choose;city.isEnabled=choose
        retry.setTitle(retryTitle,for:.normal);retry.isEnabled=canRetry;retry.isHidden = !canRetry
    }
    @objc private func openDownhill(){select?(.downhill)}
    @objc private func openCity(){select?(.city)}
    @objc private func retryCleanup(){retryAction?()}
}

@MainActor final class UnifiedNativeModeHost {
    private let window:UIWindow
    private let owner=NativeModeSwitchOwner()
    private let driveAudio=NativeDriveAudioOwner()
    // Candidate only; existing product/IPA keeps this flag OFF until the
    // actual shared landmark renderer and real device are qualified.
    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE || HIGHWAY_CITY_EXPANDED_RELICS
    private lazy var localRelics:NativeCityRelicProgress? = {
        guard let root=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        let storage=NativeCityRelicAtomicStorage(directory:root.appendingPathComponent("HighwayNativeRelicProgressV1",isDirectory:true),legacy:NativeCityRelicDefaultsStorage(.standard))
        return NativeCityRelicProgress(storage:storage)
    }()
    #endif
    private var settingsAdmission=NativeSoloSettingsAdmission()
    private var settingsPanel:NativeSoloSettingsPanel?
    private var preferences=NativeSoloAppliedPreferences.factory
    private lazy var settingsStore:NativeSoloSettingsStore? = {
        guard let directory=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        return NativeSoloSettingsStore(directory:directory,reducedMotion:UIAccessibility.isReduceMotionEnabled)
    }()
    private let build:NativeEditionBuild?
    private let menu:UnifiedNativeModeMenu
    private var catalogMenu:NativeSoloMenuController?
    private var menuPublication:NativeSoloEditionMenuPublication
    private lazy var soloGate=NativeSoloLaunchGate(owner:menuPublication.ownerID,currentSnapshot:{[weak self] in
        guard let self else{return nil}
        let eligible=self.catalogEligible
        return self.menuPublication.current(eligible:eligible,owner:self.owner)
    },admit:{[weak self] request in self?.admitCatalog(request) ?? .refused})
    private var slot:(lease:NativeEditionLease,controller:UIViewController)?
    private var currentPhase:ScenePhase = .inactive
    private var closeCompletion:(()->Void)?
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private var returnToAcademyLessons=false
    #endif
    var retryMenuFocus:(()->Void)?
    // The host chooses only when both UIKit foreground and real build
    // provenance are admitted. City choice may request one first startup;
    // actual controls and physics still wait for matched display. Downhill unchanged.
    private var focused:Bool {
        // UIApplication.applicationState describes the most active scene,
        // not an additional focus authority for this window. UISceneDelegate
        // and this exact UIWindowScene are the two agreeing observations.
        NativeMenuSceneFocus.canInteract(phaseActive:currentPhase == .active,
            sceneActive:window.windowScene?.activationState == .foregroundActive)
    }
    init(window:UIWindow){
        let info=Bundle.main.infoDictionary ?? [:]
        let identity=NativeEditionBuild(version:info["CFBundleShortVersionString"] as? String,build:info["CFBundleVersion"] as? String,canyonSource:info["HighwayNativeSourceRevision"] as? String,citySource:info["HighwaySourceRevision"] as? String)
        self.window=window;build=identity;menu=UnifiedNativeModeMenu(build:identity)
        #if HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady(),orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady(),emberResourcesReady:EmberRuntimeSceneRenderer.packageResourcesReady(),auroraResourcesReady:AuroraRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady(),orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady(),emberResourcesReady:EmberRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady(),orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady(),auroraResourcesReady:AuroraRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady(),orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady())
        #elseif HIGHWAY_NATIVE_FOXFIRE_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady())
        #else
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady())
        #else
        menuPublication=NativeSoloEditionMenuPublication(build:identity)
        #endif
        #endif
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        menuPublication.configureAcademyResources(NativeAcademyStageResources.productOfferReady())
        #endif
        // Static fallback owns only the old-owner cleanup retry. Gameplay
        // selection belongs exclusively to the real catalogue publication.
        menu.retryAction={[weak self] in self?.retry()}
    }
    func open(){showMenu();window.makeKeyAndVisible()}
    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
    /// Read-only current actual outer app ownership. No way to select,
    /// revoke, publish, mint lease, complete drain or inject a result.
    struct AcademyOuterReadout {
        let phase:NativeEditionPhase,heldLease,controllerLease:NativeEditionLease?
        let catalogCurrent,eligible,actualStageRoot,showroomResources:Bool
        let showroom:NativeSoloMenuController.AcademyOuterShowroomReadout?
    }
    func academyOuterReadout()->AcademyOuterReadout {
        .init(phase:owner.phase,heldLease:owner.heldLease,controllerLease:slot?.lease,catalogCurrent:catalogMenu.map{window.rootViewController===$0} ?? false,
              eligible:catalogEligible,actualStageRoot:slot.map{$0.controller is StageController && window.rootViewController===$0.controller} ?? false,
              showroomResources:catalogMenu?.hasShowroomResources ?? false,showroom:catalogMenu?.academyOuterShowroomReadout)
    }
    #endif
    private var catalogEligible:Bool {settingsAdmission.active==nil && menuAttachmentEligible}
    private var menuAttachmentEligible:Bool {
        guard focused,build != nil,owner.phase == .menu,owner.heldLease==nil,!owner.closeRequested,slot==nil,
              let catalogMenu,window.rootViewController===catalogMenu,!window.isHidden,catalogMenu.viewIfLoaded?.window===window else{return false}
        return true
    }
    private func ensureCatalog()->NativeSoloMenuController {
        if let catalogMenu{return catalogMenu}
        let controller=NativeSoloMenuController(gate:soloGate,requestGarage:{[weak self] snapshot in self?.admitGarage(snapshot) ?? false},requestSettings:{[weak self] snapshot in self?.openSettings(snapshot) ?? false})
        controller.onOwnerAttached={[weak self] in self?.publishCatalog()}
        catalogMenu=controller;return controller
    }
    private func revokeCatalog(){menuPublication.revoke();catalogMenu?.invalidateOwnerPresentation()}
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
    }
    private func publishCatalog(){
        guard catalogEligible,let catalogMenu else{return}
        reloadSettings()
        let fresh=menuPublication.publish(eligible:true,owner:owner)
        guard menuPublication.current(eligible:true,owner:owner) != nil else{
            waiting("Native menu qualification unavailable");return
        }
        catalogMenu.refreshOwner(resetToHome:fresh)
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if returnToAcademyLessons,fresh{returnToAcademyLessons=false;catalogMenu.showAcademyAfterReturn()}
        #endif
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        catalogMenu.setShowroomActive(true)
        #endif
    }
    private func admitGarage(_ snapshot:NativeSoloLaunchSnapshot)->Bool {
        let effects=menuPublication.admitGarage(snapshot,eligible:catalogEligible,owner:owner)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode == .city else{return false}
        revokeCatalog();apply(effects,garageLaunch:lease);return true
    }
    private func admitCatalog(_ request:NativeSoloLaunchRequest)->NativeSoloLaunchGate.Disposition {
        let eligible=catalogEligible
        let effects=menuPublication.admit(request,eligible:eligible,owner:owner)
        guard !effects.isEmpty else {
            revokeCatalog()
            Task { @MainActor [weak self] in self?.publishCatalog() }
            return .refused
        }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if case .academy=request.choice {
            guard effects.count==1,case .prepare(let lease)=effects[0],let launch=NativeAcademyPreparation(lease:lease,request:request)else{
                if effects.count==1,case .prepare(let lease)=effects[0]{apply(owner.prepared(lease,result:.neverConstructed))}
                revokeCatalog();return .refused
            }
            revokeCatalog();apply(effects,academyLaunch:launch);return .acceptedForPreparation
        }
        #endif
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        if NativeDownhillPreparation.admitsChoice(request.choice) {
            guard effects.count==1,case .prepare(let lease)=effects[0],
                  let launch=NativeDownhillPreparation(lease:lease,request:request) else {
                if effects.count==1,case .prepare(let lease)=effects[0] {apply(owner.prepared(lease,result:.neverConstructed))}
                revokeCatalog();return .refused
            }
            revokeCatalog();apply(effects,downhillLaunch:launch);return .acceptedForPreparation
        }
        #endif
        revokeCatalog();apply(effects);return .acceptedForPreparation
    }
    private func showMenu(){
        guard build != nil,focused,owner.phase == .menu,!owner.closeRequested,slot==nil else {
            revokeCatalog();window.rootViewController=menu
            let retryable=build != nil && owner.phase == .menu && !owner.closeRequested && owner.heldLease==nil && slot==nil
            let sceneState=window.windowScene.map{String(describing:$0.activationState)} ?? "unattached"
            let detail=build==nil ? "Exact build identity missing; modes unavailable" :
                "Waiting for native menu. Scene: "+sceneState+"; phase: "+String(describing:currentPhase)
            menu.status(detail,choose:false,retry:retryable,retryTitle:"Retry menu");return
        }
        let catalog=ensureCatalog()
        if window.rootViewController !== catalog {revokeCatalog();window.rootViewController=catalog}
        // UIKit attachment may arrive after the root assignment. In that
        // case viewDidAppear publishes only when the actual window agrees.
        publishCatalog()
    }
    private func waiting(_ text:String,retry:Bool=false){
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        catalogMenu?.setShowroomActive(false)
        #endif
        revokeCatalog();window.rootViewController=menu;menu.status(text,choose:false,retry:retry)
    }
    func scenePhase(_ phase:ScenePhase){
        currentPhase=phase
        if phase != .active {
            #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            catalogMenu?.setShowroomActive(false)
            #endif
            #if HIGHWAY_TIDAL_LIVE_CANDIDATE
            owner.revokeCityRoute()
            #endif
            driveAudio.stopAll();revokeSettings();revokeCatalog()
        }
        if let slot,owner.acceptsInteraction(slot.lease){
            // No active phase grant reaches a retired/waiting old child.
            if let canyon=slot.controller as? StageController{canyon.setScenePhase(phase)}
            #if !targetEnvironment(simulator)
            if let city=slot.controller as? CityDevController{city.focus(focused)}
            #endif
            #if HIGHWAY_TIDAL_LIVE_CANDIDATE
            if let tidal=slot.controller as? TidalLiveController{tidal.focus(focused)}
        #endif
            #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && !targetEnvironment(simulator)
            if let city=slot.controller as? CityAsterionProductController{city.focus(focused)}
            #endif
        }else if owner.phase == .menu {showMenu()}
    }
    private func retry(){
        guard window.rootViewController===menu else{return}
        if owner.phase == .menu,owner.heldLease==nil,!owner.closeRequested,slot==nil {
            // Merely a refresh: the same actual-scene focus and build gate
            // still decides whether the catalogue becomes available.
            retryMenuFocus?();showMenu();return
        }
        guard focused else{return};apply(owner.retryRetirement())
    }
    private func requestReturn(_ lease:NativeEditionLease){
        let effects=owner.returnToMenu(lease)
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if lease.mode == .academy,!effects.isEmpty{returnToAcademyLessons=true}
        #endif
        apply(effects)
    }
    #if HIGHWAY_TIDAL_LIVE_CANDIDATE && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    /// The active City map is the only caller. The old Stage has to deliver
    /// its real exclusive drain receipt before Tidal can be constructed.
    private func requestTidalRoute(_ lease:NativeEditionLease)->Bool {
        guard focused,slot?.lease==lease,owner.acceptsInteraction(lease) else{return false}
        let effects=owner.chooseCityRoute(.tidal,from:lease)
        guard effects.count==1,case .retire(let ticket,false)=effects[0],ticket.lease==lease else{return false}
        apply(effects);return true
    }
    #endif
    func close(_ completion:@escaping()->Void){
        guard closeCompletion==nil else{return};closeCompletion=completion;driveAudio.stopAll();revokeSettings();settingsAdmission.retire();menuPublication.retire();catalogMenu?.retireOwner()
        #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        catalogMenu?.setShowroomActive(false)
        #endif
        apply(owner.close())
    }
    private func apply(_ effects:[NativeEditionEffect],garageLaunch:NativeEditionLease?=nil,downhillLaunch:NativeDownhillPreparation?=nil,academyLaunch:NativeAcademyPreparation?=nil){
        for effect in effects {
            switch effect {
            case .prepare(let lease):
                guard owner.permitsPreparation(lease) else{continue}
                #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
                // This one simulator test exercises Academy only. Unrelated
                // device-only City or other launches explicitly refuse; no
                // synthetic controller or claimed Stage.
                guard lease.mode == .academy else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                #endif
                #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
                // Menu presentation has its own one-command fence. Never
                // allocate the new Stage while that actual owner remains.
                if let catalogMenu,catalogMenu.hasShowroomResources {
                    catalogMenu.retireShowroom {[weak self] in
                        guard let self else{return}
                        if self.owner.permitsPreparation(lease),self.focused {
                            self.apply([.prepare(lease)],garageLaunch:garageLaunch,downhillLaunch:downhillLaunch,academyLaunch:academyLaunch)
                        }else{ self.apply(self.owner.prepared(lease,result:.neverConstructed)) }
                    }
                    continue
                }
                #endif
                guard slot==nil else{waiting("Previous mode slot unexpectedly retained. Close and reopen the app.");continue}
                guard build != nil else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                let controller:UIViewController
                switch lease.mode {
                #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
                case .academy:
                    let stage=StageController()
                    guard let launch=academyLaunch,launch.lease==lease,NativeAcademyStageResources.productOfferReady(),
                          let resources=try? NativeAcademyStageResources.resolve(),stage.configureInitialAcademy(lesson:launch.lesson,resources:resources)else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                    stage.configureDrivingHUDScale(preferences);stage.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=stage
                #endif
                case .downhill:
                    let canyon=StageController()
                    // The original catalogue promised exact offline Canyon
                    // Practice, NOT the old default Recorded preview.
                    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
                    guard let launch=downhillLaunch,launch.lease==lease,
                          canyon.configureInitialSoloPractice(route:launch.route,objective:launch.objective)else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                    #else
                    guard canyon.configureInitialSoloPractice()else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                    #endif
                    canyon.configureDrivingHUDScale(preferences);canyon.driveAudio=preferences.permitsAudio(driveAudio);canyon.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=canyon
                #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                case .tidal:
                    let tidal=TidalLiveController(preferences:preferences);tidal.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=tidal
        #endif
                case .city:
                    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
                    apply(owner.prepared(lease,result:.neverConstructed));continue
                    #else
                    let city=CityDevController();city.configureDrivingHUDScale(preferences);city.driveAudio=preferences.permitsAudio(driveAudio)
                    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE
                    city.localRelicProgress=localRelics
                    #endif
                    #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
                    if garageLaunch != lease {city.configureHeliosDiagnostic(CityHeliosDiagnosticRequestX42.parse(ProcessInfo.processInfo.arguments))}
                    #endif
                    if garageLaunch==lease {city.requestInitialGarage()}else{city.requestInitialCityStart()};city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city
                    #endif
                #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
                case .expandedCity:
                    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
                    apply(owner.prepared(lease,result:.neverConstructed));continue
                    #else
                    let city=CityAsterionProductController(preferences:preferences,audio:preferences.permitsAudio(driveAudio))
                    #if HIGHWAY_CITY_EXPANDED_RELICS
                    city.localRelicProgress=localRelics
                    #endif
                    city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)}
                    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                    city.onUnifiedTidalRoute={[weak self] in self?.requestTidalRoute(lease) ?? false}
                    #endif
                    controller=city
                    #endif
                #endif
                }
                // Publish exclusive slot before UIKit could run viewDidLoad.
                // Both real controller constructors allocate lazily there.
                slot=(lease,controller);window.rootViewController=controller
                controller.loadViewIfNeeded();apply(owner.prepared(lease,result:.installed))
                scenePhase(currentPhase)
            case .retire(let ticket,let retry):
                guard owner.permitsRetirement(ticket),let slot,slot.lease==ticket.lease else{
                    apply(owner.retired(ticket,result:.blocked(retryable:false)));waiting("Previous mode cleanup could not be verified.");continue
                }
                // Remove visible stage but retain the *actual* predecessor
                // strongly in slot. No new mode buttons while drain pending.
                if let canyon=slot.controller as? StageController{canyon.setScenePhase(.inactive)}
                #if !targetEnvironment(simulator)
                if let city=slot.controller as? CityDevController{city.focus(false)}
                #endif
                #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                if let tidal=slot.controller as? TidalLiveController{tidal.focus(false)}
        #endif
                #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && !targetEnvironment(simulator)
                if let city=slot.controller as? CityAsterionProductController{city.focus(false)}
                #endif
                waiting("Stopping old mode and waiting for Metal work…")
                let done:(NativeEditionRetirementResult)->Void={[weak self,weak controller=slot.controller] result in
                    guard let self,let controller,let retained=self.slot,retained.controller===controller,retained.lease==ticket.lease,self.owner.permitsRetirement(ticket) else{return}
                    guard let resolved=self.owner.retireControllerSlot(ticket,slotLease:retained.lease,result:result)else{return}
                    // A direct successor can already own a NEW lease. The
                    // old controller slot must leave only on its exact real
                    // complete drain, before the next .prepare effect.
                    if resolved.releasesPredecessor {self.slot=nil}
                    if case .blocked(_,let canRetry)=self.owner.phase{self.waiting(canRetry ? "Previous mode cleanup blocked. Retry cleanup.":"Previous mode cleanup blocked. Close and reopen the app.",retry:canRetry)}
                    self.apply(resolved.effects)
                }
                #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS
                if let canyon=slot.controller as? StageController{canyon.retireForUnifiedMode(retry:retry,completion:done)}
                else{done(.blocked(retryable:false))}
                #else
                if let canyon=slot.controller as? StageController{canyon.retireForUnifiedMode(retry:retry,completion:done)}
                else if let city=slot.controller as? CityDevController,!retry{city.retireForUnifiedMode(completion:done)}
                else {
                    #if HIGHWAY_TIDAL_LIVE_CANDIDATE
                    if let tidal=slot.controller as? TidalLiveController,!retry{tidal.retireForUnifiedMode(completion:done);continue}
        #endif
                    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
                    if let city=slot.controller as? CityAsterionProductController,!retry{city.retireForUnifiedMode(completion:done)}
                    else{done(.blocked(retryable:false))}
                    #else
                    done(.blocked(retryable:false))
                    #endif
                }
                #endif
            case .showMenu:showMenu()
            case .closed:
                guard slot==nil,owner.heldLease==nil else{continue}
                #if HIGHWAY_NATIVE_ORIGINAL_SHOWROOM && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
                // The old window/host stays alive until genuine terminal.
                if let catalogMenu,catalogMenu.hasShowroomResources {
                    catalogMenu.retireShowroom {[weak self] in self?.apply([.closed])}
                    continue
                }
                #endif
                let done=closeCompletion;closeCompletion=nil;done?()
            }
        }
    }
}
#endif
