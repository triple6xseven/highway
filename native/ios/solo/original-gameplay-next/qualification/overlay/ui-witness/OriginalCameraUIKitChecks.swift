#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA && HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS && HIGHWAY_NATIVE_ORIGINAL_MENU
import UIKit

/// Optional next-candidate witness in the existing private Apple simulator
/// shell. Starts on the real original Home gear, then actual Settings panel,
/// actual Apply and original route cards. No product Stage/Metal/touch receipt.
@MainActor enum OriginalCameraUIKitChecks {
    struct Fault:Error{let detail:String}
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ yes:Bool,_ what:String)throws{count+=1;guard yes else{throw Fault(detail:what)}}
        func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
        func b(_ title:String,_ root:UIView)throws->UIButton{
            let matches=all(root).compactMap{$0 as? UIButton}.filter{$0.title(for:.normal)==title}
            guard matches.count==1,let item=matches.first else{throw Fault(detail:"not unique "+title)}
            return item
        }
        func tap(_ title:String,_ root:UIView)throws{
            let item=try b(title,root);try require(item.isEnabled,"actual camera control enabled "+title)
            item.sendActions(for:.touchUpInside);root.layoutIfNeeded()
        }
        func homeButton(_ suffix:String,_ root:UIView)throws->UIButton {
            let hits=all(root).filter{$0.accessibilityIdentifier=="native.solo."+suffix}
            guard hits.count==1,let actual=hits.first as? UIButton else{throw Fault(detail:"original menu control not unique "+suffix)}
            return actual
        }
        func homeTap(_ suffix:String,_ root:UIView)throws {
            let actual=try homeButton(suffix,root);try require(actual.isEnabled,"actual original menu control "+suffix)
            actual.sendActions(for:.primaryActionTriggered);root.layoutIfNeeded()
        }
        let root=parent.view!
        try require(root.window?.windowScene?.activationState == .foregroundActive && root.bounds.width>root.bounds.height,"actual foreground landscape UIKit")
        try require(SaffronRuntimeSceneRenderer.packageResourcesReady() && FoxfireRuntimeSceneRenderer.packageResourcesReady(),"actual authenticated additional Downhill resources")
        guard let info=Bundle.main.infoDictionary,let revision=info["WitnessProductRevision"] as? String,
              let build=NativeEditionBuild(version:info["WitnessProductVersion"] as? String,build:info["WitnessProductBuild"] as? String,canyonSource:revision,citySource:revision)else{throw Fault(detail:"actual witness product source identity")}
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-camera-ui-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:false),baseline=try store.read()
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true)
        var admission=NativeSoloSettingsAdmission()
        var menuRef:NativeSoloMenuController?,panel:NativeSoloSettingsPanel?,launch:NativeDownhillPreparation?
        var prefs=NativeSoloAppliedPreferences(baseline.settings),failure:String?
        var effects:[NativeEditionEffect]=[]
        func attached()->Bool{
            guard let menu=menuRef else{return false}
            return menu.parent===parent && menu.viewIfLoaded?.window===root.window && root.window?.windowScene?.activationState == .foregroundActive
        }
        func eligible()->Bool{attached() && admission.active==nil && owner.phase == .menu && owner.heldLease==nil}
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:eligible(),owner:owner)},admit:{r in
            effects=pub.admit(r,eligible:eligible(),owner:owner)
            guard effects.count==1,case .prepare(let lease)=effects[0],let exact=NativeDownhillPreparation(lease:lease,request:r)else{return .refused}
            launch=exact;return .acceptedForPreparation
        })
        func publish()throws{
            guard let menu=menuRef else{throw Fault(detail:"detached original menu")}
            prefs=NativeSoloAppliedPreferences(try store.read().settings)
            menu.configureInterface(prefs)
            try require(pub.publish(eligible:eligible(),owner:owner),"fresh actual source menu")
            menu.refreshOwner(resetToHome:true);root.layoutIfNeeded();menu.view.layoutIfNeeded()
        }
        let menu=NativeSoloMenuController(gate:gate,requestSettings:{snap in
            guard let menu=menuRef,let token=admission.begin(eligible:eligible(),exactSnapshot:pub.current(eligible:eligible(),owner:owner)==snap)else{return false}
            pub.revoke();menu.invalidateOwnerPresentation();menu.setSettingsCovered(true)
            do{
                panel=try NativeSoloSettingsPanel.open(in:menu,store:store,
                    isCurrent:{admission.accepts(token,eligible:attached() && owner.phase == .menu)},
                    finish:{_ in
                        guard admission.end(token)else{return}
                        panel=nil;menu.setSettingsCovered(false)
                        do{try publish()}catch{failure=String(describing:error)}
                    },refuse:{error in failure=String(describing:error)})
                return true
            }catch{_=admission.end(token);menu.setSettingsCovered(false);failure=String(describing:error);return false}
        })
        menuRef=menu;parent.addChild(menu);let home=menu.view!;home.frame=root.bounds;home.autoresizingMask=[.flexibleWidth,.flexibleHeight];root.addSubview(home);menu.didMove(toParent:parent)
        defer{admission.revoke();panel?.retire();panel=nil;menu.retireOwner();menu.willMove(toParent:nil);home.removeFromSuperview();menu.removeFromParent();menuRef=nil}
        try publish()
        let staleHome=try homeButton("original.downhill",home)
        try homeTap("settings",home) // Actual entry point the player uses
        guard let actual=panel,actual.parent===menu,admission.active != nil else{throw Fault(detail:"real Home gear did not open actual Options")}
        root.layoutIfNeeded();actual.view.layoutIfNeeded();try tap("Camera",actual.view)
        let stale=try b("Telephoto chase",actual.view)
        for choice in NativeOriginalDrivingCamera.allCases {
            let item=try b(choice.title,actual.view)
            try require(item.isEnabled && item.bounds.width>0 && item.bounds.height>=43.5,"actual original qualified camera target")
        }
        try tap("Velocity sling",actual.view)
        stale.sendActions(for:.touchUpInside);staleHome.sendActions(for:.primaryActionTriggered)
        try require(try store.read()==baseline,"draft and stale old camera action cannot write")
        try require(owner.heldLease==nil && effects.isEmpty,"hidden old Home route cannot mint preparation")
        try tap("Apply settings",actual.view)
        guard panel==nil,admission.active==nil,failure==nil,actual.parent==nil else{throw Fault(detail:"actual Options did not return to fresh Home")}
        var expected=baseline.settings;expected.camera="wide-sling"
        let saved=try store.read()
        try require(saved.settings==expected && saved.revision==baseline.revision+1,"exact durable original camera only")
        try require(prefs.downhillCamera.qualified(for:.saffron) == .velocitySling && prefs.downhillCamera.qualified(for:.foxfire) == .velocitySling && prefs.downhillCamera.qualified(for:.canyon) == .chase,"two genuine source owners, unchanged first Downhill")
        for (id,route) in [("ridge1",NativeDownhillPracticeRoute.saffron),("ridge2",.foxfire),("canyon",.canyon)]{
            try homeTap("original.downhill",home)
            for x in ["canyon","ridge1","ridge2"]{try require((try homeButton("original.pass."+x,home)).isEnabled,"actual exact three product route cards")}
            try homeTap("original.pass."+id,home)
            guard let picked=launch,effects==[.prepare(picked.lease)]else{throw Fault(detail:"actual original route request missing")}
            try require(picked.route==route && owner.permitsPreparation(picked.lease) && !owner.acceptsInteraction(picked.lease),"exact real preparation, no product Stage receipt")
            try require(prefs.downhillCamera.qualified(for:picked.route)==(route == .canyon ? .chase:.velocitySling),"actual durable preference consumed by exact route config")
            try require(owner.prepared(picked.lease,result:.neverConstructed)==[.showMenu],"negative preparation returns actual Home without fake installed child")
            effects=[];launch=nil;try publish()
        }
        try homeTap("settings",home)
        guard let revoked=panel else{throw Fault(detail:"real second Options missing")}
        try tap("Camera",revoked.view);try tap("Drift pivot",revoked.view)
        let apply=try b("Apply settings",revoked.view)
        admission.revoke();apply.sendActions(for:.touchUpInside)
        try require(try store.read()==saved,"revoked menu scope no preference write")
        revoked.retire();panel=nil;menu.setSettingsCovered(false)
        return count
    }
}
#endif
