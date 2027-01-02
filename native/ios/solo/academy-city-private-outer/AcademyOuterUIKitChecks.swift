#if !targetEnvironment(simulator) || !HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
#error("Actual outer app witness is private and simulator-only")
#endif
import UIKit
import SwiftUI
import MetalKit

/// Actual UnifiedNativeModeHost, original UIKit menu/buttons and same actual
/// one Stage. No user-data/record injection or use of a synthetic drawable.
@MainActor enum AcademyOuterUIKitChecks {
    typealias StageCheck=AcademyActualStageUIKitChecks
    struct Proof:Codable {
        let cameraProof:StageCheck.CameraProof
        let showroom:NativeSoloMenuController.AcademyOuterShowroomReadout
        let resourceNegatives,menuOffers,cityCloseComponent,cityShortcutComponent,academyResultComponent:Int
        let actualOuterLease,actualShowroomRetiredBeforeStage,actualReturnedLessons,actualOuterDrain,staleMenuActionRefused:Bool
    }
    static func need(_ condition:@autoclosure ()throws->Bool,_ message:String)throws{try StageCheck.check(try condition(),message)}
    static func button(_ root:UIView,_ id:String)throws->UIButton {
        guard let x=StageCheck.find(root,id)as? UIButton else{throw StageCheck.Fault(description:"missing actual menu button "+id)}
        return x
    }
    static func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
    static func academyOffers(_ menu:UIViewController)->[UIButton] {
        all(menu.view).compactMap{$0 as? UIButton}.filter{b in
            guard let id=b.accessibilityIdentifier,id.hasPrefix("native.solo.choice.explore/"),let i=Int(id.split(separator:"/").last ?? "") else{return false}
            return (0..<8).contains(i) && b.isEnabled
        }
    }
    /// Real bundle copies, actual source hashes and real Metal library
    /// function admission. A correctly formed foreign MTLB is a negative.
    static func verifyResourceGate()throws->Int {
        try need(NativeAcademyStageResources.productOfferReady(),"actual private source resources and Metal entries available")
        let fm=FileManager.default
        guard let source=Bundle.main.resourceURL else{throw StageCheck.Fault(description:"witness actual bundle resources")}
        let originalManifest=source.appendingPathComponent("SwitchbackAdditionalV1/switchback-resources.json")
        guard let json=try JSONSerialization.jsonObject(with:Data(contentsOf:originalManifest))as? [String:Any],let rows=json["active"]as? [[String:Any]],let row=rows.first(where:{$0["residency"]as? String=="additional-original-source-mesh"}),let relative=row["path"]as? String,relative.hasPrefix("meshes/"),!relative.contains("..") else{throw StageCheck.Fault(description:"actual pinned original mesh identity")}
        let changed="SwitchbackAdditionalV1/"+relative
        let leaves=["OriginalShowroomV1","FleetStockV1","SwitchbackAdditionalV1","ZxcMobile.json","ZxcMobile.materials.json","ZxcSlice.json","SwitchbackScene.metallib","OriginalFleetPreview.metallib","OriginalShowroom.metallib","default.metallib"]
        let variants=["positive","missing-mesh","damaged-mesh","foreign-scene","foreign-fleet","wrong-stock-slice","missing-default"]
        var negatives=0
        for variant in variants {
            let id=UUID().uuidString.lowercased(),root=fm.temporaryDirectory.appendingPathComponent("AcademyOuterResource-"+id+".bundle",isDirectory:true)
            try fm.createDirectory(at:root,withIntermediateDirectories:false);defer{try? fm.removeItem(at:root)}
            for leaf in leaves{try fm.copyItem(at:source.appendingPathComponent(leaf),to:root.appendingPathComponent(leaf))}
            let info:[String:Any]=["CFBundleIdentifier":"io.github.triple6xseven.highway.academy-resource-test."+id,"CFBundlePackageType":"BNDL","CFBundleName":"AcademyResourceWitness","CFBundleVersion":"1","CFBundleInfoDictionaryVersion":"6.0"]
            try PropertyListSerialization.data(fromPropertyList:info,format:.xml,options:0).write(to:root.appendingPathComponent("Info.plist"))
            switch variant {
            case "missing-mesh":try fm.removeItem(at:root.appendingPathComponent(changed))
            case "damaged-mesh":let url=root.appendingPathComponent(changed);var b=try Data(contentsOf:url);b[b.count-1]^=1;try b.write(to:url,options:.atomic)
            case "foreign-scene":let url=root.appendingPathComponent("SwitchbackScene.metallib");try fm.removeItem(at:url);try fm.copyItem(at:root.appendingPathComponent("OriginalShowroom.metallib"),to:url)
            case "foreign-fleet":let url=root.appendingPathComponent("OriginalFleetPreview.metallib");try fm.removeItem(at:url);try fm.copyItem(at:root.appendingPathComponent("OriginalShowroom.metallib"),to:url)
            case "wrong-stock-slice":let url=root.appendingPathComponent("ZxcSlice.json");try fm.removeItem(at:url);try fm.copyItem(at:root.appendingPathComponent("ZxcMobile.json"),to:url)
            case "missing-default":try fm.removeItem(at:root.appendingPathComponent("default.metallib"))
            default:break
            }
            guard let bundle=Bundle(url:root)else{throw StageCheck.Fault(description:"actual isolated. bundle creation "+variant)}
            let ready=NativeAcademyStageResources.productOfferReady(bundle:bundle)
            try need(ready==(variant=="positive"),"actual Academy resource gate "+variant)
            if variant != "positive" {negatives+=1}
        }
        return negatives
    }
    /// Real UIKit shared modal controls only, no assertion a lesson actually
    /// completed here; physical terminal correctness belongs to actual host.
    static func resultComponent(in root:UIView)throws->Int {
        var resumes=0,retries=0,nexts=0,exits=0,checks=0
        func verify(_ yes:Bool,_ what:String)throws{try need(yes,what);checks+=1}
        let card=NativeOriginalStagePause(in:root,settings:nil,exitTitle:"Lessons",resume:{resumes+=1},exit:{exits+=1},restart:{retries+=1},resultTitle:"Lesson clear",restartTitle:"Retry",hideResume:true,nextTitle:"Next",next:{nexts+=1})
        defer{card.remove()}
        card.update(canResume:false,canRestart:true,status:"Source lesson clear");root.layoutIfNeeded()
        let retry=try button(card.overlay,"original.pause.restart"),next=try button(card.overlay,"original.academy.next"),exit=try button(card.overlay,"original.pause.exit")
        try verify(StageCheck.find(card.overlay,"original.pause.resume")==nil && retry.title(for:.normal)=="Retry" && next.title(for:.normal)=="Next" && exit.title(for:.normal)=="Lessons","actual Academy terminal buttons, no Resume")
        try verify(StageCheck.find(card.overlay,"original.pause.cityCamera")==nil,"Academy terminal not City's camera")
        card.update(canResume:false,canRestart:false,status:"No current terminal lease")
        try verify(!retry.isEnabled && !next.isEnabled,"terminal operation refused when actual gate disabled")
        retry.sendActions(for:.touchUpInside);next.sendActions(for:.touchUpInside);try verify(retries==0 && nexts==0,"disabled terminal callbacks inert")
        card.update(canResume:false,canRestart:true,status:"Terminal gate")
        retry.sendActions(for:.touchUpInside);next.sendActions(for:.touchUpInside);exit.sendActions(for:.touchUpInside)
        try verify(retries==1 && nexts==1 && exits==1 && resumes==0,"actual Retry/Next/Lessons callbacks only")
        card.remove();next.sendActions(for:.touchUpInside);retry.sendActions(for:.touchUpInside);try verify(nexts==1 && retries==1,"retired terminal buttons inert")
        return checks
    }
    static func run(window:UIWindow,parent:UIViewController)async throws->Proof {
        guard MTLCreateSystemDefaultDevice() != nil else{throw StageCheck.Fault(description:"actual simulator Metal device required")}
        let negatives=try verifyResourceGate()
        try need(negatives==6,"all six actual resource negatives refused")
        // The one shared Chrome was the only source conflict in the union.
        // Exercise both old actual UIKit component paths on the same real
        // foreground root before the actual outer menu/Stage transition.
        let cityClose=try CityCloseUIKitChecks.run(in:parent.view)
        let cityShortcut=try CityCameraShortcutUIKitChecks.run(in:parent.view)
        let result=try resultComponent(in:parent.view)
        try need(cityClose>=15 && cityShortcut>=16 && result>=6 && parent.view.subviews.isEmpty,"both City controls and Academy result component retained")
        guard let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{throw StageCheck.Fault(description:"fresh actual witness store")}
        let store=NativeSoloRecordStore(directory:folder);try need(try store.academyMask()==0,"fresh witness Academy progress")
        let host=UnifiedNativeModeHost(window:window) // real actual outer owner
        host.open();host.scenePhase(.active);window.layoutIfNeeded()
        defer{if window.rootViewController !== parent{window.rootViewController=parent}}
        try await StageCheck.wait("real foreground Home menu and actual showroom GPU completion") {
            window.layoutIfNeeded();let r=host.academyOuterReadout()
            guard r.phase == .menu,r.heldLease==nil,r.controllerLease==nil,r.catalogCurrent,r.eligible,r.showroomResources,let s=r.showroom,
                  s.ownsResources,s.submitted>0,s.completed>0,s.physicalPresented==0,let menu=window.rootViewController as? NativeSoloMenuController else{return false}
            return (StageCheck.find(menu.view,"native.solo.events")as? UIButton)?.isEnabled==true
        }
        let initial=host.academyOuterReadout();guard let showroom=initial.showroom,let menu=window.rootViewController as? NativeSoloMenuController else{throw StageCheck.Fault(description:"actual showroom/menu current")}
        try button(menu.view,"native.solo.events").sendActions(for:.primaryActionTriggered)
        try button(menu.view,"native.solo.page.explore").sendActions(for:.primaryActionTriggered)
        menu.view.layoutIfNeeded();let choices=academyOffers(menu)
        try need(choices.count==8,"all eight real resource-admitted original Academy lesson cards")
        let stale=try button(menu.view,"native.solo.choice.explore/7");try need(stale.isEnabled,"real Follow the ghost lesson button")
        stale.sendActions(for:.primaryActionTriggered)
        try await StageCheck.wait("outer lease owns actual Stage after old showroom terminal drain") {
            window.layoutIfNeeded();let r=host.academyOuterReadout()
            guard case .active(let lease)=r.phase,lease.mode == .academy,r.heldLease==lease,r.controllerLease==lease,r.actualStageRoot,!r.showroomResources,!r.catalogCurrent else{return false}
            return window.rootViewController is StageController
        }
        let active=host.academyOuterReadout();guard let lease=active.heldLease,let stage=window.rootViewController as? StageController else{throw StageCheck.Fault(description:"actual exact outer Academy controller")}
        let camera=try await StageCheck.runExisting(stage,recordStore:store,focus:{phase in host.scenePhase(phase)})
        let later=host.academyOuterReadout();try need(later.heldLease==lease && later.controllerLease==lease && later.actualStageRoot && !later.showroomResources,"same actual outer Academy lease through Retry/refocus")
        // Real existing lesson exit UI. This invokes outer requestReturn and
        // actual Stage retirement, rather than a test calling retire directly.
        if StageCheck.find(stage.view,"original.pause.exit")==nil{try StageCheck.button(stage,"original.hud.pause").sendActions(for:.touchUpInside)}
        try StageCheck.button(stage,"original.pause.exit").sendActions(for:.touchUpInside)
        try await StageCheck.wait("actual outer drain, fresh Lessons menu returned") {
            window.layoutIfNeeded();let r=host.academyOuterReadout()
            return r.phase == .menu && r.heldLease==nil && r.controllerLease==nil && !r.actualStageRoot && r.catalogCurrent && r.eligible && stage.academyUIKitReadout()==nil && window.rootViewController===menu && academyOffers(menu).count==8
        }
        // A stale captured old menu control must not mint another lease
        // after the exact real old Stage drained and new menu publication.
        stale.sendActions(for:.primaryActionTriggered);await Task.yield();let returned=host.academyOuterReadout()
        try need(returned.phase == .menu && returned.heldLease==nil && returned.controllerLease==nil && window.rootViewController===menu && academyOffers(menu).count==8 && (try store.academyMask())==0,"stale old original menu callback and no invented lesson record")
        // The outer owner itself retires its re-opened menu/showroom for the
        // private test. No hidden persistent controller/command survives.
        await withCheckedContinuation{(c:CheckedContinuation<Void,Never>)in host.close{c.resume()}}
        let closed=host.academyOuterReadout();try need(closed.phase == .closed && closed.heldLease==nil && closed.controllerLease==nil && !closed.showroomResources,"actual final outer menu owner drained")
        window.rootViewController=parent;window.layoutIfNeeded()
        print("ACTUAL_ACADEMY_OUTER_MENU_SHOWROOM_GPU_STAGE_SOURCE_CAMERA_RETURN_DRAIN_PASS",showroom.submitted,showroom.completed,"physicalPresented",showroom.physicalPresented,"negative resources",negatives,"eight real cards, no public product")
        return .init(cameraProof:camera,showroom:showroom,resourceNegatives:negatives,menuOffers:8,cityCloseComponent:cityClose,cityShortcutComponent:cityShortcut,academyResultComponent:result,actualOuterLease:true,actualShowroomRetiredBeforeStage:true,actualReturnedLessons:true,actualOuterDrain:true,staleMenuActionRefused:true)
    }
}
