import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

/// Source #cityStop/#speed/.tools projection in logical points. Every
/// rectangle is a direct sibling, accounted for by the existing Arrow
/// certifier; the invisible centre is never a full-screen blocker.
struct NativeOriginalStageHUDGeometry:Equatable {
    let banner,status,tools,speed:CGRect
    static func make(safe:CGRect,map:Bool,recover:Bool,viewport:CGRect?=nil,thumbPreferences:NativeOriginalThumbPreferences?=nil,unifiedToolReservation:Bool=false,camera:Bool=false)->Self? {
        guard [safe.minX,safe.minY,safe.width,safe.height].allSatisfy({$0.isFinite}),
              safe.width>=330,safe.height>=190,safe.width>safe.height else{return nil}
        let gap:CGFloat=8,count=(recover ? 2:1)+(camera ? 1:0)
        let toolW=CGFloat(44*count+8*(count-1))
        // Same status/banner docking between City and Downhill; the
        // unoffered Recover position is spacing, not a view or hit target.
        let reservation=max(toolW,unifiedToolReservation ? 96:toolW)
        let bannerW=min(164,max(100,(safe.width-reservation-gap*2)*0.43))
        let statusW=max(44,min(200,safe.width-bannerW-reservation-gap*2))
        guard bannerW+statusW+reservation+gap*2<=safe.width else{return nil}
        let top=safe.minY
        let banner=CGRect(x:safe.minX,y:top,width:bannerW,height:44)
        let tools=CGRect(x:safe.maxX-toolW,y:top,width:toolW,height:44)
        let plannedTools=CGRect(x:safe.maxX-reservation,y:top,width:reservation,height:44)
        let status=CGRect(x:plannedTools.minX-gap-statusW,y:top,width:statusW,height:44)
        let speed=CGRect(x:safe.midX-62,y:safe.maxY-42,width:124,height:42)
        // Conservative shared placement choice only. `directViews` and
        // the actual input certifier still receive only visible controls.
        let list=[banner,status,plannedTools,speed]
        guard list.allSatisfy({safe.contains($0)}),
              !list.enumerated().contains(where:{i,a in list.dropFirst(i+1).contains(where:{a.intersects($0)})}) else{return nil}
        let preferred=Self(banner:banner,status:status,tools:tools,speed:speed)
        guard let viewport else{return preferred}
        func fits(_ boxes:[CGRect])->Bool {
            if let thumbPreferences {return NativeOriginalThumbSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil,preferences:thumbPreferences) != nil}
            return NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:boxes,heading:nil) != nil
        }
        if fits(list){return preferred}
        // Short-window source meter docking: reserve the *complete* speed
        // readout in the top strip instead of squeezing between the pedals.
        // Never omit a visible sibling or weaken the original 44pt gate.
        let smallBanner:CGFloat=94,smallSpeed:CGFloat=88
        let smallStatus=safe.width-smallBanner-smallSpeed-reservation-gap*3
        guard smallStatus>=44 else{return nil}
        let b=CGRect(x:safe.minX,y:top,width:smallBanner,height:44)
        let sp=CGRect(x:b.maxX+gap,y:top,width:smallSpeed,height:44)
        let st=CGRect(x:sp.maxX+gap,y:top,width:smallStatus,height:44)
        let compact=[b,st,plannedTools,sp]
        guard fits(compact) else{return nil}
        return .init(banner:b,status:st,tools:tools,speed:sp)
    }
}

/// Original tool row for the existing six-pad Tidal owner. Its separate
/// Send log target and two-line status survive at the left of the row.
/// Does not create Gas Lock (that Tidal input owner does not provide it).
struct NativeOriginalTidalHUDTop:Equatable {
    let menu,recover,send,legend:CGRect
    static func make(safe:CGRect)->Self? {
        guard [safe.minX,safe.minY,safe.width,safe.height].allSatisfy({$0.isFinite}),
              safe.width>=354,safe.height>=210,safe.width>safe.height else{return nil}
        let gap:CGFloat=8,x=safe.minX+gap,y=safe.minY+gap
        let menu=CGRect(x:safe.maxX-gap-44,y:y,width:44,height:44)
        let recover=CGRect(x:menu.minX-gap-44,y:y,width:44,height:44)
        let send=CGRect(x:recover.minX-gap-72,y:y,width:72,height:44)
        let label=CGRect(x:x,y:y,width:send.minX-gap-x,height:44)
        let boxes=[menu,recover,send,label]
        guard label.width>=100,boxes.allSatisfy({safe.contains($0)}),
              !boxes.enumerated().contains(where:{i,a in boxes.dropFirst(i+1).contains(where:{a.intersects($0)})}) else{return nil}
        return .init(menu:menu,recover:recover,send:send,legend:label)
    }
}
