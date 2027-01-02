#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_MENU && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_TIDAL_LIVE_CANDIDATE
import UIKit

/// TEST ONLY. Mount the actual replacement controller in an actual visible,
/// landscape UIKit parent. Real original publication/launch gate/owner; no
/// fake Stage activation/presentation, no additional product app. UIKit
/// programmatic events do not prove physical touch.
@MainActor enum OriginalMenuUIKitChecks {
    enum Failure:Error{case check(String)}
    static func run(parent:UIViewController,scale:Int=100)throws->Int {
        var count=0
        func require(_ value:Bool,_ what:String)throws{count+=1;guard value else{throw Failure.check(what)}}
        try require(parent.view.window != nil && parent.view.bounds.width>parent.view.bounds.height,"actual visible landscape parent")
        try require(OriginalHighwayUI.fontsReady,"actual original four fonts registered")
        try require(OriginalHighwayUI.font(14,weight:.medium500).fontName=="SpaceGrotesk-Medium","actual 500 face")
        try require(OriginalHighwayUI.font(14,weight:.semibold600).fontName=="SpaceGrotesk-SemiBold","actual 600 face")
        try require(OriginalHighwayUI.font(14,weight:.bold700).fontName=="SpaceGrotesk-Bold","actual 700 face")
        try require(OriginalHighwayUI.scriptFont(14).fontName=="MrDafoe-Regular","actual title script")
        for a in OriginalHighwayUI.Asset.allCases{try require(OriginalHighwayUI.image(a)?.cgImage != nil,"actual raster/WebP decode")}
        guard let info=Bundle.main.infoDictionary,let revision=info["WitnessProductRevision"] as? String,
              let build=NativeEditionBuild(version:info["WitnessProductVersion"] as? String,build:info["WitnessProductBuild"] as? String,
                                           canyonSource:revision,citySource:revision)else{throw Failure.check("exact packaged product identity")}
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        let saffron=SaffronRuntimeSceneRenderer.packageResourcesReady()
        try require(saffron,"exact real Saffron package resource pins, no renderer created")
        #else
        let saffron=false
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
        let foxfire=FoxfireRuntimeSceneRenderer.packageResourcesReady()
        try require(foxfire,"exact real Foxfire package resource pins, no renderer created")
        count += try missingFoxfire(parent:parent,build:build)
        #else
        let foxfire=false
        #endif
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:saffron,foxfireResourcesReady:foxfire),eligible=true,effects:[NativeEditionEffect]=[]
        var choice:NativeSoloChoice?,gear=0,garage=0
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:eligible,owner:owner)},admit:{r in
            choice=r.choice;effects=pub.admit(r,eligible:eligible,owner:owner);return effects.isEmpty ? .refused:.acceptedForPreparation
        })
        let menu=NativeSoloMenuController(gate:gate,requestGarage:{ exact in
            if pub.current(eligible:eligible,owner:owner)==exact{garage+=1};return false
        },requestSettings:{ exact in
            if pub.current(eligible:eligible,owner:owner)==exact{gear+=1};return false
        })
        parent.addChild(menu);let panel=menu.view!;panel.frame=parent.view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight];parent.view.addSubview(panel);menu.didMove(toParent:parent)
        defer{menu.retireOwner();menu.willMove(toParent:nil);panel.removeFromSuperview();menu.removeFromParent()}
        menu.configureInterface(.init(interfaceScale:scale,vehicleEffects:true))
        try require(pub.publish(eligible:true,owner:owner),"actual owner publish")
        menu.refreshOwner(resetToHome:true);parent.view.layoutIfNeeded();panel.layoutIfNeeded()
        func find(_ id:String,_ v:UIView)->[UIView]{
            (v.accessibilityIdentifier==id ? [v]:[])+v.subviews.flatMap{find(id,$0)}
        }
        func b(_ suffix:String)throws->UIButton{
            let all=find("native.solo."+suffix,panel)
            guard all.count==1,let button=all[0] as? UIButton else{throw Failure.check("control not unique "+suffix)}
            return button
        }
        func tap(_ suffix:String)throws{
            let control=try b(suffix);try require(control.isEnabled,"expected actual control enabled "+suffix)
            control.sendActions(for:.primaryActionTriggered);panel.layoutIfNeeded()
        }
        for id in ["arcade","city","downhill"] {
            let item=try b("original."+id);try require(item.bounds.width>=43.5 && item.bounds.height>=43.5,"actual card targets")
        }
        try require(find("native.solo.choice.city/expanded-preview",panel).isEmpty && find("native.solo.choice.city/tidal-preview",panel).isEmpty,"no native-only duplicate modes")
        let unsupported=try b("original.arcade"),city=try b("original.city")
        try require(!unsupported.isEnabled && city.isEnabled,"only real City owner admitted")
        try tap("settings");try tap("garage")
        try require(gear==1 && garage==1 && owner.heldLease==nil,"real Home callbacks only; no fabricated product presentation")
        for id in ["net.lan","net.global","online"] {let control=try b(id);try require(!control.isEnabled,"no fake connectivity")}
        try tap("original.downhill")
        for route in NativeSoloLaunchSource.routes{
            let control=try b("original.pass."+route.id)
            try require(control.isEnabled==(route.index==0 || (saffron && route.index==1) || (foxfire && route.index==2)),"exact original route offer, no alias")
        }
        // Recreated home buttons exist under original modal backdrop but
        // programmatic/stale events must not cross page/epoch authority.
        let hiddenCity=try b("original.city");hiddenCity.sendActions(for:.primaryActionTriggered)
        try require(owner.heldLease==nil && effects.isEmpty,"hidden home launch refused")
        city.sendActions(for:.primaryActionTriggered)
        try require(owner.heldLease==nil && effects.isEmpty,"detached old home launch refused")
        let oldCanyon=try b("original.pass.canyon"),oldFoxfire=try b("original.pass.ridge2")
        try tap("direction.-1")
        for route in NativeSoloLaunchSource.routes{
            let control=try b("original.pass."+route.id);try require(!control.isEnabled,"no downhill alias for uphill")
        }
        oldCanyon.sendActions(for:.primaryActionTriggered);oldFoxfire.sendActions(for:.primaryActionTriggered)
        try require(owner.heldLease==nil && effects.isEmpty,"stale held Canyon and Foxfire routes refused")
        try tap("direction.1")
        try tap("original.pass.canyon")
        guard effects.count==1,case .prepare(let canyon)=effects[0]else{throw Failure.check("no actual canyon preparation effect")}
        try require(canyon.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:0,layout:1,direction:1)) && !owner.acceptsInteraction(canyon),"actual Canyon preparation, no active result")
        try require(owner.prepared(canyon,result:.neverConstructed)==[.showMenu],"negative preparation returns menu")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        if saffron {
            try tap("original.downhill");try tap("original.pass.ridge1")
            guard effects.count==1,case .prepare(let ridge)=effects[0]else{throw Failure.check("no actual Saffron preparation effect")}
            try require(ridge.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:1,layout:1,direction:1)) && !owner.acceptsInteraction(ridge),"actual Saffron source identity, no active result")
            try require(owner.prepared(ridge,result:.neverConstructed)==[.showMenu],"negative Saffron preparation")
            effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes again")
            menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        }
        if foxfire {
            try tap("original.downhill");try tap("original.pass.ridge2")
            guard effects.count==1,case .prepare(let steps)=effects[0]else{throw Failure.check("no actual Foxfire preparation effect")}
            try require(steps.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:2,layout:1,direction:1)) && !owner.acceptsInteraction(steps),"actual Foxfire source identity, no active result")
            try require(owner.prepared(steps,result:.neverConstructed)==[.showMenu],"negative Foxfire preparation")
            effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes again")
            menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        }
        try tap("events")
        for id in ["start","lightSolo","drift"]{
            // Original event IDs appear once; exact launch choice identity
            // includes world or bots state.
            let prefix="native.solo.choice."+id+"/"
            func countPrefix(_ v:UIView)->Int{(v.accessibilityIdentifier?.hasPrefix(prefix)==true ? 1:0)+v.subviews.map{countPrefix($0)}.reduce(0,+)}
            try require(countPrefix(panel)==1,"one original event "+id)
        }
        try tap("back")
        try tap("original.city")
        #if HIGHWAY_NATIVE_WORLD_MAP_HOME
        try require(find("native.home.worldMap",panel).count==1 && effects.isEmpty && owner.heldLease==nil,"single actual City now opens the world atlas, not preparation")
        guard let close=find("native.home.worldMap.close",panel).first as? UIButton else{throw Failure.check("real world map Close")}
        close.sendActions(for:.touchUpInside);panel.layoutIfNeeded()
        try require(find("native.home.worldMap",panel).isEmpty && owner.heldLease==nil,"actual closed atlas, no launch")
        #else
        guard effects.count==1,case .prepare(let wholeCity)=effects[0]else{throw Failure.check("no actual city preparation effect")}
        try require(wholeCity.mode == .expandedCity && !owner.acceptsInteraction(wholeCity),"single actual expanded owner; no active claim")
        _=owner.prepared(wholeCity,result:.neverConstructed)
        #endif
        effects=[];eligible=false;pub.revoke();menu.invalidateOwnerPresentation()
        try require(!(try b("original.city")).isEnabled,"focus loss revokes button")
        return count
    }
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE
    /// Authentic bytes and shared pin present; only Foxfire's own library
    /// omitted. Actual resource preflight must deny Foxfire without changing
    /// Saffron/Canyon menu owners. Never load a GPU pipeline in this witness.
    private static func missingFoxfire(parent:UIViewController,build:NativeEditionBuild)throws->Int {
        var count=0
        func require(_ value:Bool,_ what:String)throws{count+=1;guard value else{throw Failure.check(what)}}
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-missing-foxfire-"+UUID().uuidString+".bundle",isDirectory:true)
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let info:[String:Any]=["CFBundleIdentifier":"io.github.triple6xseven.highway.missing-foxfire."+UUID().uuidString.lowercased(),"CFBundlePackageType":"BNDL","CFBundleName":"Missing Foxfire library"]
        try PropertyListSerialization.data(fromPropertyList:info,format:.xml,options:0).write(to:folder.appendingPathComponent("Info.plist"))
        for name in ["SaffronFullScenery.json","SaffronFullScenery.bin","SaffronSourceAppearance.json",
                     "SaffronRough.rgba","SaffronSky.xyz","SaffronSky.u16","SaffronScene.metallib",
                     "FoxfireFullScenery.json","FoxfireFullScenery.bin","FoxfireSourceAppearance.json"] {
            guard let base=Bundle.main.resourceURL else{throw Failure.check("no authentic witness resources")}
            try FileManager.default.copyItem(at:base.appendingPathComponent(name),to:folder.appendingPathComponent(name))
        }
        guard let missing=Bundle(url:folder)else{throw Failure.check("no actual omitted-resource bundle")}
        let saffron=SaffronRuntimeSceneRenderer.packageResourcesReady(bundle:missing),foxfire=FoxfireRuntimeSceneRenderer.packageResourcesReady(bundle:missing)
        try require(saffron && !foxfire,"actual Foxfire omission fails closed, Saffron real pins unaffected")
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:saffron,foxfireResourcesReady:foxfire),effects:[NativeEditionEffect]=[]
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{r in
            effects=pub.admit(r,eligible:true,owner:owner);return effects.isEmpty ? .refused:.acceptedForPreparation
        })
        let menu=NativeSoloMenuController(gate:gate)
        parent.addChild(menu);let panel=menu.view!;panel.frame=parent.view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight];parent.view.addSubview(panel);menu.didMove(toParent:parent)
        defer{menu.retireOwner();menu.willMove(toParent:nil);panel.removeFromSuperview();menu.removeFromParent()}
        try require(pub.publish(eligible:true,owner:owner),"actual absence owner publication")
        menu.refreshOwner(resetToHome:true);parent.view.layoutIfNeeded();panel.layoutIfNeeded()
        func find(_ id:String,_ v:UIView)->[UIView]{(v.accessibilityIdentifier==id ? [v]:[])+v.subviews.flatMap{find(id,$0)}}
        func b(_ suffix:String)throws->UIButton{
            let all=find("native.solo."+suffix,panel)
            guard all.count==1,let button=all[0] as? UIButton else{throw Failure.check("missing-resource view control not unique "+suffix)}
            return button
        }
        let passes=try b("original.downhill")
        try require(passes.isEnabled,"actual other Downhill present")
        passes.sendActions(for:.primaryActionTriggered);panel.layoutIfNeeded()
        let cannon=try b("original.pass.canyon"),ridge=try b("original.pass.ridge1"),steps=try b("original.pass.ridge2")
        try require(cannon.isEnabled && ridge.isEnabled && !steps.isEnabled,"actual Foxfire card denied on missing source library only")
        steps.sendActions(for:.primaryActionTriggered)
        try require(owner.heldLease==nil && effects.isEmpty,"actual absent-resource route cannot mint preparation")
        return count
    }
    #endif
}
#endif
