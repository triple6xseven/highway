#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_GARAGE && HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE && HIGHWAY_NATIVE_ORIGINAL_GARAGE_FLEET && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// Actual original UIKit view/control path, explicit controlled UNshown
/// preview eligibility. This never presents a real Metal image or confirms a
/// save. The host lifecycle and Mac GPU gates are separate evidence.
@MainActor enum OriginalGaragePlateUIKitChecks {
    struct Fault:Error{let detail:String}
    @MainActor private final class Unshown {
        var fleet=OriginalFleetBrowse(),live=true,generation:UInt64=0,label=""
        var context:OriginalFleetBrowse.Ticket? {live && fleet.snapshot.ready ? fleet.requested:nil}
        var editable:Bool{live && fleet.originalEditorAllowed}
        func lease(_ exact:OriginalFleetBrowse.Ticket?=nil)->NativeGaragePresentationLease{
            generation+=1;let g=generation
            return .init({self.live && self.generation==g && (exact.map{self.context==$0} ?? self.editable)},confirmed:{false})
        }
        func body(_ value:NativeBodyAppearanceDescriptor)throws->NativeGaragePresentationLease{guard editable,value.vehicleID==31 else{throw Fault(detail:"body outside ZXC")};return lease()}
        func finish(_ id:Int,_ value:NativeVehicleFinish)throws->NativeGaragePresentationLease{guard editable,id==31 else{throw Fault(detail:"finish outside ZXC")};return lease()}
        func plate(_ value:String)throws->NativeGaragePresentationLease{guard let exact=context else{throw Fault(detail:"plate outside current ticket")};label=value;return lease(exact)}
    }
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ value:Bool,_ what:String)throws{count+=1;guard value else{throw Fault(detail:what)}}
        func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
        func find(_ id:String,_ view:UIView)throws->UIButton{
            let matches=all(view).filter{$0.accessibilityIdentifier==id};guard matches.count==1,let b=matches[0] as? UIButton else{throw Fault(detail:"not unique "+id)};return b
        }
        let root=parent.view!,dir=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-plate-ui-"+UUID().uuidString,isDirectory:true)
        try require(root.window?.windowScene?.activationState == .foregroundActive && root.bounds.width>root.bounds.height,"actual active landscape scene")
        defer{try? FileManager.default.removeItem(at:dir)}
        let kit=NativeGarageKitFileStore(directory:dir),finish=NativeFinishFileStore(directory:dir,allowOriginalStripe:true),tune=NativeGarageTuningFileStore(directory:dir),plate=NativeOriginalPlateStore(directory:dir,allowOriginalPlate:true)
        let baseKit=try kit.load(vehicleID:31),baseFinish=try finish.load(vehicleID:31),baseTune=try tune.load(vehicleID:31)
        let p=Unshown()
        let w=try NativeOriginalGarageWorkspace(vehicleID:31,kit:kit,finishStore:finish,tuningStore:tune,body:.init(store:kit,present:p.body),
            finish:.init(store:finish,allowOriginalStripe:true,present:p.finish),tune:.init(store:tune,isCurrent:{p.editable}),
            lookShelf:.init(directory:dir),setupShelf:.init(directory:dir,tuning:tune),nitroStore:.init(directory:dir),
            editable:{p.editable},inspection:.init(),inspectYaw:{_ in},closed:{})
        w.configureOriginalPlate(.init(store:plate,present:p.plate),context:{p.context},ready:{p.context != nil});try w.begin()
        var yaw=1.1,errorCount=0
        let view=NativeOriginalGarageView(work:w,close:{},readYaw:{yaw},orbit:{yaw=$0},fittingChanged:{_ in})
        view.frame=root.bounds;view.autoresizingMask=[.flexibleWidth,.flexibleHeight];root.addSubview(view)
        defer{try? w.abandon();p.live=false;view.removeFromSuperview()}
        w.onError={_ in errorCount+=1}
        view.configureFleet{[weak view] id in
            guard !w.isPending,let ticket=p.fleet.request(id)else{return false}
            // Only a test carousel request, never a renderer receipt.
            view?.setFleetSnapshot(p.fleet.snapshot)
            return p.fleet.requested==ticket
        }
        view.setFleetSnapshot(p.fleet.snapshot);root.layoutIfNeeded();view.layoutIfNeeded()
        try require(!(try find("licencePlate",view)).isEnabled,"plate unavailable before first selected body")
        func fixtureShown()throws{
            try require(p.fleet.confirm(p.fleet.requested),"explicit test browse fixture")
            if p.fleet.requested.vehicleID==31{w.plateReturnedToStock()}
            view.setFleetSnapshot(p.fleet.snapshot);root.layoutIfNeeded();view.setNeedsLayout();view.layoutIfNeeded()
        }
        try fixtureShown()
        var seen=Set<Int>()
        for index in 0..<33 {
            let id=p.fleet.requested.vehicleID;seen.insert(id)
            let plateButton=try find("licencePlate",view),star=try find("plateStar",view),heart=try find("plateHeart",view),reset=try find("plateReset",view)
            try require(plateButton.isEnabled && star.isEnabled && heart.isEnabled && !reset.isEnabled,"global source plate row current car \(id)")
            try require(plateButton.currentTitle=="HIGHWAY" && w.canEdit==(id==31),"global default and ZXC-only body editor")
            guard let scroll=all(view).compactMap({$0 as? UIScrollView}).first else{throw Fault(detail:"actual scroll container absent")}
            scroll.scrollRectToVisible(plateButton.convert(plateButton.bounds,to:scroll),animated:false);root.layoutIfNeeded();view.layoutIfNeeded()
            guard let frame=OriginalGarageLayout.measure(root:view.bounds,safe:view.safeAreaLayoutGuide.layoutFrame,page:w.page) else{throw Fault(detail:"actual garage layout missing")}
            for b in [plateButton,star,heart,reset] {
                let r=b.convert(b.bounds,to:view)
                try require(r.width>24 && r.height>=43.5 && frame.workshop.minX-1<=r.minX && r.maxX<=frame.workshop.maxX+1,"plate row horizontal safe geometry")
            }
            try require(star.bounds.width>=43.5 && heart.bounds.width>=43.5,"actual symbol touch targets")
            // Real UIButton action from the original user's entry. No
            // confirmed renderer receipt: the durable store must stay empty.
            star.sendActions(for:.touchUpInside);view.layoutIfNeeded()
            try require(try w.isPending && p.label=="★" && (plate.read()) == .fresh,"real unshown star preview")
            try require(!(try find("next",view)).isEnabled && !(try find("plateStar",view)).isEnabled,"pending excludes browse/second edit")
            w.plateFrameDidChange();try require(try w.isPending && (plate.read()) == .fresh,"unshown cannot become saved")
            let cancel=try find("plateCancel",view);try require(cancel.isEnabled,"real cancel control");cancel.sendActions(for:.touchUpInside)
            try require(try !w.isPending && p.label=="" && (plate.read()) == .fresh && abs(yaw-1.1)<1e-12,"cancel restores and keeps orbit")
            if index != 32 {
                let next=try find("next",view);try require(next.isEnabled,"next original car available");next.sendActions(for:.touchUpInside)
                try require(p.fleet.snapshot.awaitingCar && !w.originalPlateCanBegin,"no edit on pending different car")
                try fixtureShown()
            }
        }
        try require(seen==Set(0..<33),"all actual original carousel car IDs")
        let select=try find("select",view)
        if p.fleet.requested.vehicleID != 31 {try require(select.currentTitle=="Return to ZXC","no fake drive selection");select.sendActions(for:.touchUpInside);try fixtureShown()}
        try require(w.canEdit && w.finishView != nil && w.originalPlateCanBegin,"actual Finish rebind")
        try require(try kit.load(vehicleID:31)==baseKit && finish.load(vehicleID:31)==baseFinish && tune.load(vehicleID:31)==baseTune,"all unrelated durable stores unchanged")
        try require(try errorCount==0 && (plate.read()) == .fresh,"no false save")
        return count
    }
}
#endif
