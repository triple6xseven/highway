#if canImport(UIKit) && HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED
import UIKit
@MainActor enum West147MapUIKitChecks {
    enum Failure:Error{case check(String)}
    static func run(parent:UIViewController)throws->Int {
        var n=0
        func check(_ yes:Bool,_ what:String)throws{n+=1;guard yes else{throw Failure.check(what)}}
        let actual=try NativeCityHomeMapSource.installed(),atlas=try NativeCityMapAtlas.load(),old=CityExpandedScopeSeal.observedNorthCorridor144.ids,new=CityExpandedScopeSeal.observedWestOrchid147.ids
        try check(CityExpandedWorldDomain.product == .observedWestOrchid147 && CityTileGrid.asterionSceneIDs==new && actual.sealed==new && actual.sourceDigest=="06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c","actual installed selected manifest and exact product")
        try check(old.count==144 && new.count==147 && Set(new).subtracting(Set(old))==[110,111,112] && !new.contains(109) && !new.contains(166),"exact additive product map")
        func edges(_ a:[(NativeCityMapPoint,NativeCityMapPoint)])->Set<String>{Set(a.map{p,q in "\(Int(p.x)),\(Int(p.z)): \(Int(q.x)),\(Int(q.z))"})}
        var expected=Set<String>();let ids=Set(new)
        for id in new{let col=id%18,row=id/18,x=col*120,z=row*120
            if row==0 || !ids.contains(id-18){expected.insert("\(x),\(z): \(x+120),\(z)")}
            if row==17 || !ids.contains(id+18){expected.insert("\(x),\(z+120): \(x+120),\(z+120)")}
            if col==0 || !ids.contains(id-1){expected.insert("\(x),\(z): \(x),\(z+120)")}
            if col==17 || !ids.contains(id+1){expected.insert("\(x+120),\(z): \(x+120),\(z+120)")}
        }
        try check(edges(actual.scopeEdges)==expected && expected.count==120 && edges(NativeCityMapSnapshot.scopeEdges(sealed:old)).count==118 && edges(NativeCityMapSnapshot.scopeEdges(sealed:old)) != expected,"real exterior boundary changed without fake grid")
        try check((0..<9).map{actual.count(in:$0)}==[0,27,16,24,33,4,0,18,25],"exact selected packaged region census")
        var previous:[UInt8]?=nil,closed=0
        func all(_ id:String,_ v:UIView)->[UIView]{(v.accessibilityIdentifier==id ? [v]:[])+v.subviews.flatMap{all(id,$0)}}
        for (x,id) in [(-780.0,110),(-660.0,111),(-540.0,112)]{
            let z = -300.0,pose=try NativeCityMapSnapshot(x:x,z:z,azimuth:0,tick:700,sealed:actual.sealed,resident:[id],atlas:atlas)
            try check(pose.tile==id && pose.point==NativeCityMapPoint(x+1080,z+1080) && pose.sealed==new,"actual new source marker")
            do{_=try NativeCityMapSnapshot(x:x,z:z,azimuth:0,tick:700,sealed:old,resident:[id],atlas:atlas);throw Failure.check("old scope accepted new marker")}catch NativeCityMapError.invalidScope{n+=1}
            var mounted:NativeCityMapOverlay?
            let overlay=NativeCityMapOverlay(atlas:atlas,snapshot:pose,interfaceScale:1.0,onClose:{if let current=mounted{closed+=1;current.removeFromSuperview();mounted=nil}});mounted=overlay
            overlay.frame=parent.view.bounds;parent.view.addSubview(overlay);defer{overlay.revokeAuthority();overlay.removeFromSuperview();mounted=nil};parent.view.layoutIfNeeded();overlay.layoutIfNeeded()
            try check(overlay.window===parent.view.window&&overlay.accessibilityViewIsModal,"actual attached read-only map")
            guard let canvas=all("city.chart.atlas",overlay).first,let close=all("city.map.close",overlay).first as? UIButton else{throw Failure.check("actual controls")}
            canvas.layoutIfNeeded();canvas.layer.displayIfNeeded();let w=Int(canvas.bounds.width),h=Int(canvas.bounds.height);try check(w>=80&&h>=80,"actual chart size")
            var bytes=[UInt8](repeating:0,count:w*h*4)
            let ok=bytes.withUnsafeMutableBytes{raw->Bool in guard let ctx=CGContext(data:raw.baseAddress,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue|CGBitmapInfo.byteOrder32Big.rawValue)else{return false};ctx.translateBy(x:0,y:CGFloat(h));ctx.scaleBy(x:1,y:-1);canvas.layer.render(in:ctx);return true}
            try check(ok&&bytes.contains{$0 != 0},"native map raster")
            if let previous{try check(previous != bytes,"different actual new sector marker renders")};previous=bytes
            try check(!close.isHidden&&close.isEnabled,"actual close");close.sendActions(for:.touchUpInside);try check(mounted==nil && overlay.superview==nil,"close callback detached actual overlay")
        }
        try check(closed==3&&parent.view.subviews.isEmpty,"read-only map dismissal, no Stage/drive permit")
        return n
    }
}
#endif
