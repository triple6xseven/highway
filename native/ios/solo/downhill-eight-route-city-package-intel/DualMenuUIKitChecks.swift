#if canImport(UIKit) && HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_AURORA_ROUTE
import UIKit
import Metal
/// Genuine eight-route simulator UIKit control tree and real per-resource preflight. Existing owners only.
@MainActor enum DualMenuUIKitChecks {
    enum Failure:Error{case refused(String)}
    static func readiness(_ bundle:Bundle)->[Bool]{[true,SaffronRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),FoxfireRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),PearlRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),VioletRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),OrchardRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),EmberRuntimeSceneRenderer.packageResourcesReady(bundle:bundle),AuroraRuntimeSceneRenderer.packageResourcesReady(bundle:bundle)]}
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws{count+=1;guard try yes()else{throw Failure.refused(what)}}
        guard let info=Bundle.main.infoDictionary,let rev=info["WitnessProductRevision"] as? String,let build=NativeEditionBuild(version:info["WitnessProductVersion"] as? String,build:info["WitnessProductBuild"] as? String,canyonSource:rev,citySource:rev),let actual=Bundle.main.resourceURL,let device=MTLCreateSystemDefaultDevice()else{throw Failure.refused("real simulator bundle and Metal")}
        try require(parent.view.window != nil && parent.view.bounds.width>parent.view.bounds.height,"actual foreground landscape")
        let all=readiness(.main);try require(all.allSatisfy{$0},"all eight authentic offers")
        func exercise(_ ready:[Bool],missing:Int?)throws {
            let owner=NativeModeSwitchOwner();var p=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:ready[1],foxfireResourcesReady:ready[2],pearlResourcesReady:ready[3],violetResourcesReady:ready[4],orchardResourcesReady:ready[5],emberResourcesReady:ready[6],auroraResourcesReady:ready[7]),effects:[NativeEditionEffect]=[];var choice:NativeSoloChoice?
            let gate=NativeSoloLaunchGate(owner:p.ownerID,currentSnapshot:{p.current(eligible:true,owner:owner)},admit:{r in choice=r.choice;effects=p.admit(r,eligible:true,owner:owner);return effects.isEmpty ? .refused:.acceptedForPreparation})
            let menu=NativeSoloMenuController(gate:gate);parent.addChild(menu);let panel=menu.view!;panel.frame=parent.view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight];parent.view.addSubview(panel);menu.didMove(toParent:parent)
            defer{menu.retireOwner();menu.willMove(toParent:nil);panel.removeFromSuperview();menu.removeFromParent()}
            try require(p.publish(eligible:true,owner:owner),"actual menu owner publish")
            guard let snapshot=p.current(eligible:true,owner:owner)else{throw Failure.refused("actual owner snapshot")}
            try require(snapshot.offers.count==(missing==nil ? 35:31),"actual offer count")
            menu.refreshOwner(resetToHome:true);parent.view.layoutIfNeeded();panel.layoutIfNeeded()
            func find(_ id:String,_ v:UIView)->[UIView]{(v.accessibilityIdentifier==id ? [v]:[])+v.subviews.flatMap{find(id,$0)}}
            func b(_ suffix:String)throws->UIButton{let a=find("native.solo."+suffix,panel);guard a.count==1,let item=a[0]as? UIButton else{throw Failure.refused("actual control \(suffix)")};return item}
            func tap(_ suffix:String)throws{let item=try b(suffix);try require(item.isEnabled,"actual enabled \(suffix)");item.sendActions(for:.primaryActionTriggered);panel.layoutIfNeeded()}
            try tap("original.downhill")
            for r in NativeSoloLaunchSource.routes {try require((try b("original.pass."+r.id)).isEnabled==(r.index<8 && ready[r.index]),"exact resource-bound actual route card")}
            if let missing {
                let m=try b("original.pass.ridge\(missing)");m.sendActions(for:.primaryActionTriggered);try require(owner.heldLease==nil && effects.isEmpty,"missing route did not prepare")
                let pass=try NativeSoloPassChoice(index:missing,layout:1,direction:1)
                for o in NativeSoloObjective.allCases{try require(snapshot.offers[.mountainTrials(pass,o)]==nil,"missing real Trial owner offer")}
                menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded();try tap("events");try tap("page.tougeEvents");try tap("trials.route.\(missing)")
                for o in NativeSoloObjective.allCases{try tap("objective."+o.rawValue);let disabled=try b("trials.drive");try require(!disabled.isEnabled,"missing route actual Start disabled");disabled.sendActions(for:.primaryActionTriggered);try require(owner.heldLease==nil && effects.isEmpty,"missing trial did not prepare")};return
            }
            let stale=[try b("original.pass.ridge6"),try b("original.pass.ridge7")];try tap("direction.-1")
            for r in NativeSoloLaunchSource.routes{try require(!(try b("original.pass."+r.id)).isEnabled,"uphill refused for actual card")}
            for b0 in stale{b0.sendActions(for:.primaryActionTriggered)};try require(owner.heldLease==nil && effects.isEmpty,"actual stale card actions revoked")
            try tap("direction.1")
            func reset()throws{effects=[];try require(p.publish(eligible:true,owner:owner),"actual owner republished");menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()}
            for index in 6...7 {
                if index==7{try tap("original.downhill")};try tap("original.pass.ridge\(index)")
                guard effects.count==1,case .prepare(let lease)=effects[0]else{throw Failure.refused("actual quick practice")}
                try require(lease.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:index,layout:1,direction:1)) && !owner.acceptsInteraction(lease),"actual route identity, no minted player")
                try require(owner.prepared(lease,result:.neverConstructed)==[.showMenu],"negative prepare returns menu");try reset()
            }
            for index in 6...7 {for objective in NativeSoloObjective.allCases {
                try tap("events");try tap("page.tougeEvents");for i in 0..<8{try require((try b("trials.route.\(i)")).isEnabled,"real route trial card")};try tap("trials.route.\(index)");try tap("objective."+objective.rawValue)
                let old=try b("trials.drive");try tap("direction.-1");try require(!(try b("trials.drive")).isEnabled,"actual new uphill Start denied");old.sendActions(for:.primaryActionTriggered);try require(owner.heldLease==nil && effects.isEmpty,"old actual trial action revoked")
                try tap("direction.1");try tap("trials.drive");guard effects.count==1,case .prepare(let lease)=effects[0]else{throw Failure.refused("actual route Trial preparation")}
                try require(lease.mode == .downhill && choice == .mountainTrials(try NativeSoloPassChoice(index:index,layout:1,direction:1),objective) && !owner.acceptsInteraction(lease),"actual new route+mode identity");try require(owner.prepared(lease,result:.neverConstructed)==[.showMenu],"negative trial preparation");try reset()
            }}
        }
        try exercise(all,missing:nil)
        // Six distinct physical Bundle instances: missing valid library, foreign valid simulator library, corrupted authentic binary. Never mock resource readiness.
        let names=["Saffron","Foxfire","Pearl","Violet","Orchard","Ember","Aurora"].flatMap{[$0+"FullScenery.json",$0+"FullScenery.bin",$0+"SourceAppearance.json",$0+"Scene.metallib"]}+["SaffronRough.rgba","SaffronSky.xyz","SaffronSky.u16"]
        for (index,title) in [(6,"Ember"),(7,"Aurora")] {for variant in ["missing","foreign","damaged"] {
            let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-build70-"+UUID().uuidString+".bundle",isDirectory:true);try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true);defer{try? FileManager.default.removeItem(at:folder)}
            let info:[String:Any]=["CFBundleIdentifier":"io.github.triple6xseven.highway.build70-negative."+UUID().uuidString.lowercased(),"CFBundlePackageType":"BNDL","CFBundleName":"Private new route negative"]
            try PropertyListSerialization.data(fromPropertyList:info,format:.xml,options:0).write(to:folder.appendingPathComponent("Info.plist"))
            let shader=title+"Scene.metallib"
            for n in names {
                if n==shader && variant=="missing"{continue};let source=(n==shader && variant=="foreign") ? "VioletScene.metallib":n
                try FileManager.default.copyItem(at:actual.appendingPathComponent(source),to:folder.appendingPathComponent(n))
            }
            if variant=="foreign"{let lib=try device.makeLibrary(URL:folder.appendingPathComponent(shader));try require(lib.makeFunction(name:"violetSkyFragment") != nil && lib.makeFunction(name:title.lowercased()+"SkyFragment")==nil,"real valid foreign shader symbol cannot replace route")}
            if variant=="damaged"{let asset=folder.appendingPathComponent(title+"FullScenery.bin");var raw=try Data(contentsOf:asset);raw[raw.count-1] ^= 1;try raw.write(to:asset)}
            guard let variantBundle=Bundle(url:folder)else{throw Failure.refused("real negative Bundle")};let ready=readiness(variantBundle)
            try require(ready.enumerated().allSatisfy{$0.element==($0.offset != index)},"only one new route rejected by actual resource preflight")
            try exercise(ready,missing:index)
        }}
        return count
    }
}
#endif
