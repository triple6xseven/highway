#if canImport(UIKit) && HIGHWAY_NATIVE_WORLD_MAP_HOME && HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION && HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_TIDAL_LIVE_CANDIDATE
import UIKit

/// Private actual UIKit simulator views, native publication, durable settings
/// and control callbacks. Never constructs a Stage or claims a rendered/physical frame.
@MainActor enum WorldMapRideUIKitChecks {
    enum Failure:Error {case check(String)}
    struct Counter {
        var count=0
        mutating func require(_ value:Bool,_ what:String)throws {count+=1;guard value else{throw Failure.check(what)}}
    }
    private static func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
    private static func item(_ id:String,_ root:UIView)throws->UIView {
        let values=all(root).filter{$0.accessibilityIdentifier==id}
        guard values.count==1,let value=values.first else{throw Failure.check("not unique: "+id)}
        return value
    }
    private static func button(_ id:String,_ root:UIView)throws->UIButton {
        guard let value=try item(id,root) as? UIButton else{throw Failure.check("not button: "+id)};return value
    }
    private static func label(_ id:String,_ root:UIView)throws->String? {guard let value=try item(id,root) as? UILabel else{throw Failure.check("not label: "+id)};return value.text}
    private static func mount(_ menu:NativeSoloMenuController,in parent:UIViewController){
        parent.addChild(menu);let panel=menu.view!;panel.frame=parent.view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight];parent.view.addSubview(panel);menu.didMove(toParent:parent)
        parent.view.layoutIfNeeded();panel.layoutIfNeeded()
    }
    private static func unmount(_ menu:NativeSoloMenuController){menu.retireOwner();menu.willMove(toParent:nil);menu.view.removeFromSuperview();menu.removeFromParent()}
    private static func layout(_ root:UIView){root.setNeedsLayout();root.layoutIfNeeded()}
    private static func visibleTarget(_ b:UIButton,in root:UIView,safe:CGRect,counter:inout Counter)throws {
        // Scroll the actual aside, not a surrogate button or a hidden event.
        var v=b.superview
        while let parent=v {if let scroll=parent as? UIScrollView{scroll.layoutIfNeeded();scroll.scrollRectToVisible(b.convert(b.bounds,to:scroll),animated:false)};v=parent.superview}
        root.layoutIfNeeded()
        let frame=b.convert(b.bounds,to:root)
        try counter.require(b.window===root.window && !b.isHidden && b.isEnabled && frame.width>=43.5 && frame.height>=43.5,"actual attached enabled 44pt target: \(String(describing:b.accessibilityIdentifier))")
        try counter.require(safe.insetBy(dx:-1,dy:-1).contains(frame),"actual target within safe layout")
        let hit=root.hitTest(.init(x:frame.midX,y:frame.midY),with:nil)
        try counter.require(hit===b || hit?.isDescendant(of:b)==true,"actual target wins hit test")
    }
    private static func tap(_ id:String,_ root:UIView,counter:inout Counter,primary:Bool=false)throws {
        let b=try button(id,root);try counter.require(b.isEnabled,"enabled: "+id)
        b.sendActions(for:primary ? .primaryActionTriggered:.touchUpInside);layout(root)
    }
    static func run(parent:UIViewController)async throws->Int {
        var c=Counter();let root=parent.view!
        try c.require(root.window != nil && root.bounds.width>root.bounds.height,"actual foreground landscape")
        guard let atlas=NativeCityMapAtlas.shared,let info=Bundle.main.infoDictionary,let revision=info["WitnessProductRevision"] as? String,
              let build=NativeEditionBuild(version:info["WitnessProductVersion"] as? String,build:info["WitnessProductBuild"] as? String,canyonSource:revision,citySource:revision)
        else{throw Failure.check("actual bundled atlas/build identity")}
        // Independently load the real authenticated installed selected manifest.
        // No fake package or supplied tile list; product worker must read it too.
        let reference=try NativeCityHomeMapSource.installed()
        try c.require(reference.sealed==CityExpandedWorldDomain.product.tileIDs && reference.sealed.count>=136,"actual product-selected native world scope")
        try c.require(atlas.zones.count==9 && atlas.roads.count==45,"exact original source atlas")
        let owner=NativeModeSwitchOwner()
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady())
        var eligible=true,selected:NativeSoloChoice?,effects=[NativeEditionEffect](),calls=0
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:eligible,owner:owner)},admit:{request in
            calls+=1;selected=request.choice;effects=pub.admit(request,eligible:eligible,owner:owner);return effects.isEmpty ? .refused:.acceptedForPreparation
        })
        let menu=NativeSoloMenuController(gate:gate,requestGarage:{_ in false},requestSettings:{_ in false})
        mount(menu,in:parent);var mounted=true;defer{if mounted{unmount(menu)}}
        menu.configureInterface(.init(interfaceScale:85,vehicleEffects:false,presentationRate:.fps30));try c.require(pub.publish(eligible:true,owner:owner),"real Home publication")
        menu.refreshOwner(resetToHome:true);layout(menu.view)
        let panel=menu.view!,mapID="native.home.worldMap",homeID="native.solo.original.city",driveID=mapID+".driveCity",tidalID=mapID+".tidal",closeID=mapID+".close"
        let home=try button(homeID,panel)
        try c.require(home.isEnabled,"one actual City home card")
        try tap(homeID,panel,counter:&c,primary:true)
        try c.require(calls==0 && owner.heldLease==nil && effects.isEmpty,"Home City opens read-only map, not auto-launch")
        let earlyClose=try button(closeID,panel)
        // Close before background verification is permitted to publish UI;
        // the immutable result may be cached, but may not reopen the map.
        try tap(closeID,panel,counter:&c)
        try c.require(all(panel).allSatisfy{$0.accessibilityIdentifier != mapID},"map closed without lease")
        earlyClose.sendActions(for:.touchUpInside);home.sendActions(for:.primaryActionTriggered)
        try c.require(calls==0 && all(panel).allSatisfy{$0.accessibilityIdentifier != mapID},"stale closed map and old Home controls cannot relaunch")
        try tap(homeID,panel,counter:&c,primary:true)
        for _ in 0..<120 {
            if (try? button(driveID,panel).isEnabled)==true{break}
            try await Task.sleep(nanoseconds:50_000_000);layout(panel)
        }
        let map=try item(mapID,panel),drive=try button(driveID,panel),tidal=try button(tidalID,panel)
        let safe=panel.safeAreaLayoutGuide.layoutFrame
        try c.require(drive.isEnabled && tidal.isEnabled && map.accessibilityViewIsModal,"actual worker and actual distinct offers")
        try c.require(try label(mapID+".scope",panel)=="Native driving area · \(reference.sealed.count)/324 districts","actual package-derived selected count displayed")
        try c.require(all(map).filter{$0.accessibilityIdentifier=="city.chart.atlas"}.count==1,"one original chart canvas")
        try visibleTarget(try button(closeID,panel),in:panel,safe:safe,counter:&c)
        for zone in 0..<9 {
            let id="city.world.reference.zone.\(zone)",b=try button(id,panel)
            try visibleTarget(b,in:panel,safe:safe,counter:&c)
            b.sendActions(for:.touchUpInside);layout(panel)
            try c.require(try label(mapID+".zone",panel)==atlas.zones[zone].name,"actual original zone name")
            try c.require(try label(mapID+".zoneDetail",panel)=="\(reference.count(in:zone)) of 36 tiles in selected native area","reference only actual zone count")
            try c.require(calls==0 && owner.heldLease==nil,"map browse cannot choose travel or Stage")
        }
        try c.require(!all(map).contains{$0.accessibilityIdentifier?.hasPrefix("city.chart.action.")==true},"no active Stage/map travel action")
        try visibleTarget(drive,in:panel,safe:safe,counter:&c);try visibleTarget(tidal,in:panel,safe:safe,counter:&c)
        menu.setSettingsCovered(true);drive.sendActions(for:.touchUpInside);tidal.sendActions(for:.touchUpInside)
        try c.require(calls==0 && owner.heldLease==nil,"covered map cannot launch")
        menu.setSettingsCovered(false);try tap(closeID,panel,counter:&c);drive.sendActions(for:.touchUpInside);tidal.sendActions(for:.touchUpInside)
        try c.require(calls==0 && owner.heldLease==nil,"detached launch controls lose authority")
        try tap(homeID,panel,counter:&c,primary:true)
        let actualCity=try button(driveID,panel);try visibleTarget(actualCity,in:panel,safe:safe,counter:&c)
        actualCity.sendActions(for:.touchUpInside)
        guard effects.count==1,case .prepare(let city)=effects[0]else{throw Failure.check("actual City preparation lease")}
        try c.require(calls==1 && selected == .expandedCity && city.mode == .expandedCity && !owner.acceptsInteraction(city),"one real City preparation, never fake activation")
        actualCity.sendActions(for:.touchUpInside);try c.require(calls==1,"duplicate old City button cannot launch twice")
        try c.require(owner.prepared(city,result:.neverConstructed)==[.showMenu],"real no-Stage preparation failure returns Home")
        effects=[];try c.require(pub.publish(eligible:true,owner:owner),"actual fresh Home generation")
        menu.refreshOwner(resetToHome:true);layout(panel);try tap(homeID,panel,counter:&c,primary:true)
        let actualTidal=try button(tidalID,panel);try visibleTarget(actualTidal,in:panel,safe:safe,counter:&c)
        actualCity.sendActions(for:.touchUpInside);try c.require(calls==1,"old City lease cannot cross new Tidal map")
        actualTidal.sendActions(for:.touchUpInside)
        guard effects.count==1,case .prepare(let district)=effects[0]else{throw Failure.check("actual Tidal preparation lease")}
        try c.require(calls==2 && selected == .tidal && district.mode == .tidal && district != city && !owner.acceptsInteraction(district),"distinct genuine Tidal offer, no fabricated map location")
        actualTidal.sendActions(for:.touchUpInside);try c.require(calls==2,"duplicate old Tidal event refused")
        try c.require(owner.prepared(district,result:.neverConstructed)==[.showMenu],"actual district no-Stage return")
        effects=[];try c.require(pub.publish(eligible:true,owner:owner),"actual map republish")
        menu.refreshOwner(resetToHome:true);layout(panel);try tap(homeID,panel,counter:&c,primary:true)
        let revoked=try button(driveID,panel);eligible=false;pub.revoke();menu.invalidateOwnerPresentation();revoked.sendActions(for:.touchUpInside)
        try c.require(calls==2 && owner.heldLease==nil && effects.isEmpty,"focus/snapshot revocation prevents old map launch")
        // Close and remove the real menu before testing direct actual Pause/HUD siblings.
        unmount(menu);mounted=false
        c.count += try rideUI(in:root)
        return c.count
    }
    private static func rideUI(in root:UIView)throws->Int {
        var c=Counter();let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-ride-map-ui-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:false),baseline=try store.read()
        var selected=baseline.settings;selected.control = .thumb;selected.padAnchor = .anywhere;selected.camera="tele-chase";selected.graphics.target = .f30;selected.effects=false;selected.interfaceScale=85
        let saved=try store.save(selected,replacing:baseline),pref=NativeSoloAppliedPreferences(saved.settings)
        try c.require(try store.read()==saved && pref.thumbPreferences != nil && pref.downhillCamera == .teleChase,"actual durable settings, no made-up UI state")
        var map=0,recover=0,pause=0,resume=0,exit=0,restart=0
        func contents(_ v:UIView)->[String]{all(v).compactMap{($0 as? UILabel)?.text}}
        func contains(_ s:String,_ v:UIView)->Bool{contents(v).contains{$0.contains(s)}}
        var common:[CGRect]?
        for city in [true,false] {
            let camera:NativeRideAppliedPresentation.Camera=city ? .sharedChase:.downhill(pref.downhillCamera)
            let applied=NativeRideAppliedPresentation(preferences:pref,camera:camera,gasLock:true)
            let chrome=NativeOriginalStageChrome(in:root,title:city ? "City":"Saffron Ridge",interfaceScale:pref.interfaceScale,thumbPreferences:pref.thumbPreferences,map:city ? {map+=1}:nil,recover:city ? {recover+=1}:nil,menu:{pause+=1})
            defer{chrome.remove()};chrome.layout(in:root);layout(root)
            chrome.apply(.init(title:city ? "City":"Saffron Ridge",detail:city ? "Map ›":"01:24",speed:20,reverse:false,running:true,status:"",canMap:city,canRecover:city))
            try c.require(chrome.speed.accessibilityValue=="72 km/h","same actual HUD speed projection")
            let forms=[chrome.banner.frame,chrome.status.frame,chrome.speed.frame]
            if let common {try c.require(forms==common,"same common HUD structure for both routes")}else{common=forms}
            try c.require(chrome.tools.frame.width==(city ? 96:44),"only actual action hit width")
            try c.require(all(root).contains{$0.accessibilityIdentifier=="original.hud.recover"}==city,"actual City-only Recover, no dummy Downhill")
            for v in chrome.directViews {try c.require(v.bounds.width>0 && v.window===root.window && root.safeAreaLayoutGuide.layoutFrame.insetBy(dx:-1,dy:-1).contains(v.frame),"actual common HUD safe geometry")}
            try tap("original.hud.pause",root,counter:&c)
            let card=NativeOriginalStagePause(in:root,settings:nil,resume:{resume+=1},exit:{exit+=1},restart:{restart+=1},recover:city ? {recover+=1}:nil,appliedRide:applied)
            defer{card.remove()};card.update(canResume:true,canRestart:!city,canRecover:city,status:"Paused");layout(root);layout(card.overlay)
            try tap("original.options.tab.view",card.overlay,counter:&c)
            try c.require(contains("30 FPS · Set from the main menu.",card.overlay) && contains("85% · Set from the main menu.",card.overlay),"same actually applied FPS and interface size")
            try tap("original.options.tab.sound",card.overlay,counter:&c)
            try c.require(contains("Effects off · Set from the main menu.",card.overlay),"same actual applied effects preference")
            try tap("original.options.tab.controls",card.overlay,counter:&c)
            try c.require(contains("Thumb · Anywhere ·",card.overlay),"same actual Thumb configuration")
            try tap("original.options.tab.camera",card.overlay,counter:&c)
            try c.require(contains(camera.detail,card.overlay),"actual per-route camera, no unsupported City setting")
            try c.require(all(card.overlay).contains{$0.accessibilityIdentifier=="original.pause.recover"}==city,"actual mode-only Pause recovery")
            let old=try button("original.pause.resume",card.overlay);try tap("original.pause.resume",card.overlay,counter:&c);card.remove();old.sendActions(for:.touchUpInside)
            try c.require(try store.read()==saved,"pause display and stale event do not write durable store")
            chrome.remove()
        }
        try c.require(pause==2 && resume==2 && exit==0 && restart==0 && map==0 && recover==0,"only explicit actual UI callbacks")
        return c.count
    }
}
#endif
