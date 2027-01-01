#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_GARAGE && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// TEST ONLY: actual UIKit garage view and its real workspace/editor stores.
/// The UI boundary never provides a confirmed presentation lease. No vehicle
/// mesh, Metal displayed frame or saved preview is claimed or simulated.
@MainActor enum OriginalGarageUIKitChecks {
    struct Fault:Error{let detail:String}
    @MainActor private final class Unshown {
        var generation=0,eligible=true
        func lease()->NativeGaragePresentationLease {
            generation+=1
            let exact=generation
            return .init({self.eligible && self.generation==exact},confirmed:{false})
        }
        func body(_ value:NativeBodyAppearanceDescriptor)throws->NativeGaragePresentationLease{lease()}
        func finish(_ id:Int,_ value:NativeVehicleFinish)throws->NativeGaragePresentationLease{guard id==31 else{throw Fault(detail:"unexpected car")};return lease()}
    }
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ value:Bool,_ what:String)throws{count+=1;guard value else{throw Fault(detail:what)}}
        func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
        func find(_ id:String,_ view:UIView)throws->UIButton{
            let matches=all(view).filter{$0.accessibilityIdentifier==id}
            guard matches.count==1,let button=matches[0] as? UIButton else{throw Fault(detail:"not unique "+id)}
            return button
        }
        let root=parent.view!
        try require(root.window?.windowScene?.activationState == .foregroundActive && root.bounds.width>root.bounds.height,"actual active landscape scene")
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-garage-ui-"+UUID().uuidString,isDirectory:true)
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let kit=NativeGarageKitFileStore(directory:folder),finish=NativeFinishFileStore(directory:folder),tuning=NativeGarageTuningFileStore(directory:folder)
        let looks=NativeBodyLookShelfStore(directory:folder),sets=NativeGarageSetupShelf(directory:folder,tuning:tuning),nitro=NativeNitroStore(directory:folder)
        let p=Unshown(),body=NativeGarageEditSession(store:kit,present:p.body),paint=NativeFinishEditSession(store:finish,present:p.finish),tune=NativeGarageTuningEditSession(store:tuning,isCurrent:{p.eligible})
        let originalPaint=try finish.load(vehicleID:31),originalKit=try kit.load(vehicleID:31),originalSetup=try tuning.load(vehicleID:31)
        var closed=0,fitEvents:[Bool]=[],yaw=0.38
        let work=try NativeOriginalGarageWorkspace(vehicleID:31,kit:kit,finishStore:finish,tuningStore:tuning,body:body,finish:paint,tune:tune,lookShelf:looks,setupShelf:sets,nitroStore:nitro,editable:{p.eligible},inspection:NativeGarageInspectionMemory(),inspectYaw:{yaw=$0},closed:{closed+=1})
        try work.begin()
        defer{try? work.abandon();p.eligible=false}
        let view=NativeOriginalGarageView(work:work,close:{try? work.close()},readYaw:{yaw},orbit:{yaw=$0},fittingChanged:{fitEvents.append($0)})
        view.frame=root.bounds;view.autoresizingMask=[.flexibleWidth,.flexibleHeight];root.addSubview(view)
        defer{view.removeFromSuperview()}
        func assertLayout(_ page:OriginalGaragePage)throws{
            root.layoutIfNeeded();view.setNeedsLayout();view.layoutIfNeeded()
            guard let geometry=OriginalGarageLayout.measure(root:view.bounds,safe:view.safeAreaLayoutGuide.layoutFrame,page:page)else{throw Fault(detail:"no actual geometry "+page.rawValue)}
            try require(view.hasOriginalLayout && view.window===root.window && work.page==page,"actual source page "+page.rawValue)
            let safe=geometry.safe
            for tab in OriginalGaragePage.allCases {
                let v=try find("garage"+tab.rawValue,view),f=v.convert(v.bounds,to:view)
                try require(f.width>25 && f.height>=43.5 && safe.insetBy(dx:-1,dy:-1).contains(f) && geometry.workshop.insetBy(dx:-1,dy:-1).contains(f),"actual safe tab "+tab.rawValue)
                try require(v.isEnabled==(tab != .vinyl),"real editor eligibility "+tab.rawValue)
                try require(v.accessibilityTraits.contains(.selected)==(tab==page),"current source selection")
            }
            for id in ["leaveGarage","select"]{
                let b=try find(id,view),f=b.convert(b.bounds,to:view)
                try require(f.width>=43.5 && f.height>=43.5 && safe.insetBy(dx:-1,dy:-1).contains(f),"actual visible source control "+id)
            }
        }
        try assertLayout(.finish)
        try require(work.finishView != nil && work.bodyView==nil && work.tuneView==nil,"only current editor")
        for page in [OriginalGaragePage.body,.specs,.tuning,.finish] {
            let item=try find("garage"+page.rawValue,view);item.sendActions(for:.touchUpInside)
            try assertLayout(page)
        }
        try require(fitEvents==[true,false,true,false],"actual page fitting callbacks")
        try require(abs(yaw-0.38)<1e-12 && work.finishView != nil && work.bodyView==nil && work.tuneView==nil,"no fake camera reset or second editor")
        // Actual current source paint preview may not become durable without
        // a real matched frame. Check real view command and storage boundary.
        guard let current=work.currentFinish else{throw Fault(detail:"missing actual finish")}
        let next=(current.paint+1)%NativeVehicleFinish.paints.count
        work.paint(next);root.layoutIfNeeded();view.layoutIfNeeded()
        try require(work.isPending && !work.canEdit && (try finish.load(vehicleID:31))==originalPaint,"unshown preview never written")
        work.presentationDidChange()
        try require(work.isPending && (try finish.load(vehicleID:31))==originalPaint,"unconfirmed receipt never promoted")
        try require((try kit.load(vehicleID:31))==originalKit && (try tuning.load(vehicleID:31))==originalSetup,"other real stores unchanged")
        try work.abandon()
        try require(work.retired && closed==0,"explicit test teardown, no product close callback")
        return count
    }
}
#endif
