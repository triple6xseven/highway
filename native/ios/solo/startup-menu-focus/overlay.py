"""One exact Build39 owner, bounded scene-specific activation reconciliation."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='c31941ef07fa548357bdf3b272e6b11fad0b9008052d07ed468fc74a32816c9a'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam drift '+a);return s.replace(a,b,1)
def transform(files):
 need(len(files)==285 and digest(files)==BASE,'exact Build39 graph required')
 n='UnifiedNativeModeApplication.swift';s=files[n].decode()
 s=edit(s,'    private weak var host:UnifiedNativeModeHost?\n    private var app:', '    private weak var host:UnifiedNativeModeHost?\n    private weak var connectedScene:UIWindowScene?\n    private var focusSignal=NativeMenuSceneFocus()\n    private var deliveredFocus:UUID?\n    private var activationRetry:Task<Void,Never>?\n    private var app:')
 s=edit(s,'        window=UIWindow(windowScene:scene);app?.connect(self)','''        connectedScene=scene;window=UIWindow(windowScene:scene)
        NotificationCenter.default.addObserver(self,selector:#selector(sceneActivatedNotification(_:)),name:UIScene.didActivateNotification,object:scene)
        app?.connect(self)''')
 s=edit(s,'    func install(_ host:UnifiedNativeModeHost){self.host=host;host.open();sendActualPhase()}','''    func install(_ host:UnifiedNativeModeHost){
        self.host=host
        host.retryMenuFocus={[weak self] in
            guard let self,let window=self.window,window.isKeyWindow,
                  window.windowScene?.activationState == .foregroundActive else{return}
            self.activateCurrentScene()
        }
        host.open()
        if window?.windowScene?.activationState == .foregroundActive {activateCurrentScene()}
        else {host.scenePhase(window?.windowScene?.activationState == .background ? .background:.inactive)}
    }''')
 s=edit(s,'''    private func sendActualPhase(){
        let state=window?.windowScene?.activationState
        host?.scenePhase(state == .foregroundActive ? .active: state == .background ? .background:.inactive)
    }
    func sceneDidBecomeActive(_ scene:UIScene){sendActualPhase()}
    func sceneWillResignActive(_ scene:UIScene){host?.scenePhase(.inactive)}
    func sceneDidEnterBackground(_ scene:UIScene){host?.scenePhase(.background)}
    func sceneDidDisconnect(_ scene:UIScene){host?.scenePhase(.inactive);app?.disconnect(self,host:host);host=nil;window=nil}''','''    private func activateCurrentScene(){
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
    }''')
 s=edit(s,'    private var closeCompletion:(()->Void)?','    private var closeCompletion:(()->Void)?\n    var retryMenuFocus:(()->Void)?')
 s=edit(s,'private var focused:Bool {currentPhase == .active && window.windowScene?.activationState == .foregroundActive && UIApplication.shared.applicationState == .active}', '''private var focused:Bool {
        // UIApplication.applicationState describes the most active scene,
        // not an additional focus authority for this window. UISceneDelegate
        // and this exact UIWindowScene are the two agreeing observations.
        NativeMenuSceneFocus.canInteract(phaseActive:currentPhase == .active,
            sceneActive:window.windowScene?.activationState == .foregroundActive)
    }''')
 s=edit(s,'func status(_ text:String,choose:Bool,retry canRetry:Bool){loadViewIfNeeded();statusLabel.text=text;downhill.isEnabled=choose;city.isEnabled=choose;retry.isEnabled=canRetry;retry.isHidden = !canRetry}', '''func status(_ text:String,choose:Bool,retry canRetry:Bool,retryTitle:String="Retry old-owner cleanup"){
        loadViewIfNeeded();statusLabel.text=text;statusLabel.accessibilityIdentifier="native.edition.status"
        downhill.isEnabled=choose;city.isEnabled=choose
        retry.setTitle(retryTitle,for:.normal);retry.isEnabled=canRetry;retry.isHidden = !canRetry
    }''')
 s=edit(s,'''            menu.status(build==nil ? "Exact build identity missing; modes unavailable":"Waiting for active native menu",choose:false,retry:false);return''','''            let retryable=build != nil && owner.phase == .menu && !owner.closeRequested && owner.heldLease==nil && slot==nil
            let sceneState=window.windowScene.map{String(describing:$0.activationState)} ?? "unattached"
            let detail=build==nil ? "Exact build identity missing; modes unavailable" :
                "Waiting for native menu. Scene: "+sceneState+"; phase: "+String(describing:currentPhase)
            menu.status(detail,choose:false,retry:retryable,retryTitle:"Retry menu");return''')
 s=edit(s,'    private func retry(){guard focused,window.rootViewController===menu else{return};apply(owner.retryRetirement())}', '''    private func retry(){
        guard window.rootViewController===menu else{return}
        if owner.phase == .menu,owner.heldLease==nil,!owner.closeRequested,slot==nil {
            // Merely a refresh: the same actual-scene focus and build gate
            // still decides whether the catalogue becomes available.
            retryMenuFocus?();showMenu();return
        }
        guard focused else{return};apply(owner.retryRetirement())
    }''')
 out=dict(files);out[n]=s.encode();out['NativeMenuSceneFocus.swift']=(HERE/'NativeMenuSceneFocus.swift').read_bytes()
 return out
if __name__=='__main__':
 src,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists(),'fresh output required')
 files={p.name:p.read_bytes() for p in src.iterdir()};res=transform(files);out.mkdir()
 for n,b in res.items():(out/n).write_bytes(b)
 print('ASHLEY_NATIVE_MENU_FOCUS_GRAPH_PASS inputs=286 graphSHA='+digest(res)+' activation=false')
