#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// Pending actual Apple UIKit witness extension. The private Simulator mounts
/// the exact product map, real map admission/guide owner and source height
/// file; the Stage's real separate host test qualifies physical ownership.
/// Programmatic UIKit events do not prove physical touch or iPhone GPU/FPS.
@MainActor enum MapGuideUIKitChecks {
    enum Failure:Error{case check(String)}
    static func run(parent:UIViewController,domain:CityExpandedWorldDomain = .product)throws->Int {
        var n=0
        func check(_ v:Bool,_ what:String)throws{n+=1;guard v else{throw Failure.check(what)}}
        func need<T>(_ v:T?,_ label:String)throws->T{guard let x=v else{throw Failure.check(label)};return x}
        try check(parent.view.window != nil && parent.view.bounds.width>parent.view.bounds.height,"actual foreground landscape")
        let cat=try NativeCityChartCatalog.load(),atlas=try NativeCityMapAtlas.load(),world=try NativeCityStreetGuideWorld.load()
        try check(domain == .observed136 || domain == .observedNorthCorridor144,"explicit qualified guide source scope fixture")
        let sealed=domain.tileIDs,scope=try need(NativeCityGuideScope(sealed),"actual sealed scope descriptor")
        try check(sealed.count == (domain == .observedNorthCorridor144 ? 144:136),"exact selected source cohort")
        // Both actual scope paths have eight points; North144 reselects
        // the ordinary central corridor, never a Pearl ridge3 route.
        let expected:[NativeCityGuidePoint] = domain == .observedNorthCorridor144 ? [.init(0,127),.init(0,-840),.init(0,-1080),.init(240,-1080),.init(240,960),.init(720,960),.init(720,743),.init(717,743)] : [.init(0,127),.init(0,-120),.init(240,-120),.init(240,-1080),.init(240,960),.init(720,960),.init(720,743),.init(717,743)]
        let root=try need(Bundle.main.resourceURL,"witness resource root").appendingPathComponent("CityFullHeightStoreV1"),motion=NativeCityGuideMotion(point:.init(0,127),altitude:0,heading:0,groundY:0,airborne:false,terrain:true,tick:700,warp:1)
        let point=try NativeCityMapSnapshot(x:0,z:127,azimuth:0,tick:700,sealed:sealed,resident:[170,171,188,189],atlas:atlas)
        let stage=UUID();var admission=NativeCityMapAdmission(),owner=NativeCityStreetGuideOwner(),opened=0,closures=0,reads=0,selectionEffects=0
        var mounted:NativeCityMapOverlay?
        defer{mounted?.revokeAuthority();mounted?.removeFromSuperview()}
        func all(_ id:String,_ view:UIView)->[UIView]{(view.accessibilityIdentifier==id ? [view]:[])+view.subviews.flatMap{all(id,$0)}}
        func button(_ id:String,_ panel:NativeCityMapOverlay)throws->UIButton{let a=all(id,panel);try check(a.count==1,"unique UI ID "+id);return try need(a.first as? UIButton,id)}
        func visible(_ v:UIView,in panel:NativeCityMapOverlay)throws{
            var parent=v.superview
            while let p=parent{if let scroll=p as? UIScrollView{scroll.layoutIfNeeded();scroll.scrollRectToVisible(v.convert(v.bounds,to:scroll),animated:false)};parent=p.superview}
            panel.layoutIfNeeded()
            let box=v.convert(v.bounds,to:panel),safe=panel.bounds.inset(by:panel.safeAreaInsets)
            try check(v.bounds.width>=43.5&&v.bounds.height>=43.5 && safe.insetBy(dx:-1,dy:-1).contains(box),"44pt actual safe target \(v.accessibilityIdentifier ?? "")")
            let hit=panel.hitTest(.init(x:box.midX,y:box.midY),with:nil)
            try check(hit===v || hit?.isDescendant(of:v)==true,"actual UIKit hit owner")
        }
        func tap(_ id:String,_ panel:NativeCityMapOverlay)throws{let b=try button(id,panel);try visible(b,in:panel);b.sendActions(for:.touchUpInside);panel.layoutIfNeeded()}
        func open()throws->NativeCityMapOverlay {
            let ticket=try need(admission.begin(focused:true,paused:true),"exact map admission"),identity=NativeCityChartIdentity(mapTicket:ticket,stageOwner:stage,revision:700,pose:point)
            let ids=owner.offerIDs(stage:stage,motion:motion,scope:scope,world:world,catalog:cat);try check(Set(ids)==Set(["relay-commons","moonchalk"]),"only actual covered destinations")
            let offers=ids.map{NativeCityChartOffer(id:UUID(),identity:identity,key:.site($0),verb:.guide)}
            let v=NativeCityChartOwnerView(identity:identity,offers:offers,knownPassIDs:[],completedStopIDs:[],discoveredNoteIDs:[],relicRemainingByZone:nil,challengeEnabled:nil,activeSiteID:nil,weather:nil,daily:nil,drivers:[],records:nil)
            let a=try need(NativeCityChartAuthority(view:v,catalog:cat,displayedPose:point,isCurrent:{id in admission.ticket==ticket&&id==identity},perform:{o in
                selectionEffects+=1
                let result=owner.choose(o,identity:identity,actualStage:stage,motion:motion,world:world,catalog:cat,height:{
                    reads+=1;guard let store=try? CityFullHeightStore(fileURL:root.appendingPathComponent("height.bin"),manifestURL:root.appendingPathComponent("height.json"))else{return nil}
                    return NativeCityGuideHeightSampler(scope:scope,read:store.verifiedTile).height
                })
                return .init(grantID:o.id,identity:identity,outcome:result == .refused ? .refused:.committed,message:String(describing:result))
            }),"actual map authority")
            let overlay=NativeCityMapOverlay(atlas:atlas,snapshot:point,interfaceScale:1.10,authority:a,streetGuide:owner.guide,onClose:{
                if admission.close(ticket){closures+=1;mounted?.removeFromSuperview();mounted=nil}
            })
            mounted=overlay;opened+=1;overlay.frame=parent.view.bounds;overlay.autoresizingMask=[.flexibleWidth,.flexibleHeight];parent.view.addSubview(overlay);parent.view.layoutIfNeeded();overlay.layoutIfNeeded()
            try check(overlay.window===parent.view.window&&overlay.accessibilityViewIsModal,"actual attached modal map")
            return overlay
        }
        func chartPixels(_ panel:NativeCityMapOverlay)throws->[UInt8]{
            let map=try need(all("city.chart.atlas",panel).first,"actual canvas");map.layoutIfNeeded();map.layer.displayIfNeeded()
            let w=Int(map.bounds.width.rounded(.down)),h=Int(map.bounds.height.rounded(.down));try check(w>=80&&h>=80,"actual chart size")
            var bytes=[UInt8](repeating:0,count:w*h*4)
            let ok=bytes.withUnsafeMutableBytes{raw->Bool in
                guard let c=CGContext(data:raw.baseAddress,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue|CGBitmapInfo.byteOrder32Big.rawValue)else{return false}
                c.translateBy(x:0,y:CGFloat(h));c.scaleBy(x:1,y:-1);map.layer.render(in:c);return true
            };try check(ok,"real chart layer raster");return bytes
        }
        var panel=try open()
        try tap("city.chart.vista.moonchalk",panel)
        let before=try chartPixels(panel),go=try button("city.chart.action.Guide me",panel)
        try check(go.title(for:.normal)=="Show street route" && owner.guide==nil && reads==0 && selectionEffects==0,"selection is not route effect")
        try visible(go,in:panel);go.sendActions(for:.touchUpInside)
        try check(mounted==nil&&closures==1&&reads==1&&selectionEffects==1&&owner.guide?.points==expected,"actual tap consumes source route")
        go.sendActions(for:.touchUpInside);try check(reads==1&&selectionEffects==1,"old detached guide button cannot replay")
        panel=try open()
        let clearer=try button("city.chart.action.Guide me",panel)
        try check(clearer.title(for:.normal)=="Clear route","original reopened selection and clear action")
        let after=try chartPixels(panel);try check(before.count==after.count,"same actual chart geometry")
        let changed=zip(before,after).enumerated().filter{(i,p) in i%4 != 3 && p.0 != p.1}.count
        try check(changed>40,"actual active guide cyan source path changes chart raster")
        try visible(clearer,in:panel);clearer.sendActions(for:.touchUpInside)
        try check(owner.guide==nil&&mounted==nil&&opened==2&&closures==2&&reads==1&&selectionEffects==2,"actual clear route no new height read or warp")
        panel=try open();try tap("city.chart.vista.windglass",panel)
        try check(all("city.chart.action.Guide me",panel).isEmpty,"no phantom guide to unadmitted Windglass")
        try tap("city.map.close",panel);try check(mounted==nil&&closures==3&&reads==1,"close remains paused authority cleanup")
        return n
    }
}
#endif
