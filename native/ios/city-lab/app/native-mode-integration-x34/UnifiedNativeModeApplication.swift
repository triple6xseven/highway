#if canImport(UIKit) && HIGHWAY_NATIVE_UNIFIED_X34 && HIGHWAY_RESTRICTED_PRACTICE && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
import UIKit
import SwiftUI

/// A single UIKit app entry point replaces both old @main entry points
/// in this *explicit* future same-bundle build. Existing controllers remain
/// the actual window roots (no foreign overlay steals game touch targets).
@main @MainActor final class UnifiedNativeModeApplication: UIResponder, UIApplicationDelegate {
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
    private var activationEpoch=UUID()
    private var app:UnifiedNativeModeApplication?{UIApplication.shared.delegate as? UnifiedNativeModeApplication}
    func scene(_ scene:UIScene,willConnectTo session:UISceneSession,options connectionOptions:UIScene.ConnectionOptions) {
        guard let scene=scene as? UIWindowScene else{return}
        window=UIWindow(windowScene:scene)
        // App activation and scene activation can arrive in either order.
        // Re-evaluate the *actual* UIKit states from both notifications, not a
        // timer/poll, and never grant a stage while either is inactive.
        NotificationCenter.default.addObserver(self,selector:#selector(appDidActivate(_:)),name:UIApplication.didBecomeActiveNotification,object:nil)
        NotificationCenter.default.addObserver(self,selector:#selector(appWillDeactivate(_:)),name:UIApplication.willResignActiveNotification,object:nil)
        NotificationCenter.default.addObserver(self,selector:#selector(appDidBackground(_:)),name:UIApplication.didEnterBackgroundNotification,object:nil)
        app?.connect(self)
    }
    func install(_ host:UnifiedNativeModeHost){self.host=host;host.open();sendActualPhase()}
    func waitForDrain(){
        let menu=UnifiedNativeModeMenu(build:nil)
        menu.status("Waiting for previous Metal owner",choose:false,retry:false)
        window?.rootViewController=menu;window?.makeKeyAndVisible()
    }
    private func sendActualPhase(){
        let state=window?.windowScene?.activationState
        host?.scenePhase(state == .foregroundActive ? .active: state == .background ? .background:.inactive)
    }
    @objc private func appDidActivate(_ note:Notification){sendActualPhase();refreshAfterUIKitTransition()}
    @objc private func appWillDeactivate(_ note:Notification){activationEpoch=UUID();host?.scenePhase(.inactive)}
    @objc private func appDidBackground(_ note:Notification){activationEpoch=UUID();host?.scenePhase(.background)}
    private func refreshAfterUIKitTransition(){
        // One deferred re-read, guarded by exact current scene/window. This
        // covers activation state changing after the immediate UIKit callback.
        guard let scene=window?.windowScene else{return}
        let epoch=activationEpoch
        DispatchQueue.main.async{[weak self,weak scene] in
            guard let self,let scene,self.activationEpoch==epoch,self.window?.windowScene===scene else{return}
            self.sendActualPhase()
        }
    }
    func sceneDidBecomeActive(_ scene:UIScene){sendActualPhase();refreshAfterUIKitTransition()}
    func sceneWillResignActive(_ scene:UIScene){activationEpoch=UUID();host?.scenePhase(.inactive)}
    func sceneDidEnterBackground(_ scene:UIScene){activationEpoch=UUID();host?.scenePhase(.background)}
    func sceneDidDisconnect(_ scene:UIScene){activationEpoch=UUID();NotificationCenter.default.removeObserver(self);host?.scenePhase(.inactive);app?.disconnect(self,host:host);host=nil;window=nil}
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
        let content=UIStackView(arrangedSubviews:[heading,version,statusLabel,choices,retry]);content.axis = .vertical;content.spacing=10;content.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(content);let safe=view.safeAreaLayoutGuide
        let width=content.widthAnchor.constraint(equalToConstant:430);width.priority = .defaultHigh
        NSLayoutConstraint.activate([width,content.centerXAnchor.constraint(equalTo:safe.centerXAnchor),content.centerYAnchor.constraint(equalTo:safe.centerYAnchor),content.widthAnchor.constraint(lessThanOrEqualTo:safe.widthAnchor,constant:-20),content.topAnchor.constraint(greaterThanOrEqualTo:safe.topAnchor,constant:4),content.bottomAnchor.constraint(lessThanOrEqualTo:safe.bottomAnchor,constant:-4)])
    }
    func status(_ text:String,choose:Bool,retry canRetry:Bool){loadViewIfNeeded();statusLabel.text=text;downhill.isEnabled=choose;city.isEnabled=choose;retry.isEnabled=canRetry;retry.isHidden = !canRetry}
    @objc private func openDownhill(){select?(.downhill)}
    @objc private func openCity(){select?(.city)}
    @objc private func retryCleanup(){retryAction?()}
}

@MainActor final class UnifiedNativeModeHost {
    private let window:UIWindow
    private let owner=NativeModeSwitchOwner()
    private let build:NativeEditionBuild?
    private let menu:UnifiedNativeModeMenu
    private var slot:(lease:NativeEditionLease,controller:UIViewController)?
    private var currentPhase:ScenePhase = .inactive
    private var closeCompletion:(()->Void)?
    // The host chooses only when both UIKit foreground and real build
    // provenance are admitted. Child's actual internal Resume remains in
    // charge of simulation; mode selection never resumes a practice run.
    private var focused:Bool {NativeEditionForegroundAdmission.focused(phaseActive:currentPhase == .active,sceneActive:window.windowScene?.activationState == .foregroundActive,appActive:UIApplication.shared.applicationState == .active)}
    private var canChoose:Bool {NativeEditionForegroundAdmission.canChoose(focused:focused,buildValid:build != nil,menu:owner.phase == .menu,slotEmpty:slot==nil)}
    init(window:UIWindow){
        let info=Bundle.main.infoDictionary ?? [:]
        let identity=NativeEditionBuild(version:info["CFBundleShortVersionString"] as? String,build:info["CFBundleVersion"] as? String,canyonSource:info["HighwayNativeSourceRevision"] as? String,citySource:info["HighwaySourceRevision"] as? String)
        self.window=window;build=identity;menu=UnifiedNativeModeMenu(build:identity)
        menu.select={[weak self] mode in self?.choose(mode)};menu.retryAction={[weak self] in self?.retry()}
    }
    func open(){showMenu();window.makeKeyAndVisible()}
    private func showMenu(){
        window.rootViewController=menu
        let text=build==nil ? "Exact build identity missing; modes unavailable" : !focused ? "Waiting for foreground activation…" : "Choose an offline native mode. City is a bounded preview."
        menu.status(text,choose:canChoose,retry:false)
    }
    private func waiting(_ text:String,retry:Bool=false){window.rootViewController=menu;menu.status(text,choose:false,retry:retry)}
    func scenePhase(_ phase:ScenePhase){
        currentPhase=phase
        if let slot,owner.acceptsInteraction(slot.lease){
            // No active phase grant reaches a retired/waiting old child.
            if let canyon=slot.controller as? StageController{canyon.setScenePhase(phase)}
            if let city=slot.controller as? CityDevController{city.focus(focused)}
        }else if owner.phase == .menu {showMenu()}
    }
    private func choose(_ mode:NativeEditionMode){guard canChoose else{return};apply(owner.choose(mode))}
    private func retry(){guard focused else{return};apply(owner.retryRetirement())}
    private func requestReturn(_ lease:NativeEditionLease){apply(owner.returnToMenu(lease))}
    func close(_ completion:@escaping()->Void){
        guard closeCompletion==nil else{return};closeCompletion=completion
        apply(owner.close())
    }
    private func apply(_ effects:[NativeEditionEffect]){
        for effect in effects {
            switch effect {
            case .prepare(let lease):
                guard owner.permitsPreparation(lease) else{continue}
                guard slot==nil else{waiting("Previous mode slot unexpectedly retained. Close and reopen the app.");continue}
                guard build != nil else{apply(owner.prepared(lease,result:.neverConstructed));continue}
                let controller:UIViewController
                switch lease.mode {
                case .downhill:
                    let canyon=StageController();canyon.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=canyon
                case .city:
                    let city=CityDevController();city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city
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
                if let city=slot.controller as? CityDevController{city.focus(false)}
                waiting("Stopping old mode and waiting for Metal work…")
                let done:(NativeEditionRetirementResult)->Void={[weak self,weak controller=slot.controller] result in
                    guard let self,let controller,self.slot?.controller===controller,self.slot?.lease==ticket.lease,self.owner.permitsRetirement(ticket) else{return}
                    let effects=self.owner.retired(ticket,result:result)
                    if self.owner.heldLease==nil {self.slot=nil}
                    if case .blocked(_,let canRetry)=self.owner.phase{self.waiting(canRetry ? "Previous mode cleanup blocked. Retry cleanup.":"Previous mode cleanup blocked. Close and reopen the app.",retry:canRetry)}
                    self.apply(effects)
                }
                if let canyon=slot.controller as? StageController{canyon.retireForUnifiedMode(retry:retry,completion:done)}
                else if let city=slot.controller as? CityDevController,!retry{city.retireForUnifiedMode(completion:done)}
                else{done(.blocked(retryable:false))}
            case .showMenu:showMenu()
            case .closed:
                guard slot==nil,owner.heldLease==nil else{continue}
                let done=closeCompletion;closeCompletion=nil;done?()
            }
        }
    }
}
#endif
