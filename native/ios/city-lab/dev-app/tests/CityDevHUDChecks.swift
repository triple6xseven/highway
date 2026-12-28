import Foundation

@main enum CityDevHUDChecks {
    static func main() {
        let cases: [(CGFloat,CGFloat,CGFloat,CGFloat,CGFloat)] = [
            (568,320,0,0,0),(667,375,0,0,0),(736,414,0,0,0),
            (812,375,44,44,21),(844,390,47,47,21),(852,393,59,59,21),
            (896,414,44,44,21),(932,430,59,59,21),
            (844,390,47,0,21),(844,390,0,47,21)]
        for (w,h,l,r,b) in cases {
            let outer=CGRect(x:0,y:0,width:w,height:h)
            let safe=CGRect(x:l+16,y:8,width:w-l-r-32,height:h-b-16)
            let hud=CGRect(x:(w+l-r-CityDevHUDMetrics.width)/2,y:CityDevHUDMetrics.top,
                width:CityDevHUDMetrics.width,height:CityDevHUDMetrics.height)
            guard let layout=NativeArrowSurfaceLayout.make(viewport:outer,safe:safe,occupied:[hud],heading:nil) else {
                fatalError("Original Arrows layout refused landscape \(w)x\(h) \(l)/\(r)")
            }
            precondition(layout.frames.count==7)
            for box in layout.frames.values {
                precondition(safe.contains(box) && !box.intersects(hud) && box.width>=44 && box.height>=44)
            }
            // An owner that omits its real HUD from the obstacle lease is not
            // tested by this host geometry gate; actual UIKit attachment is separate.
            precondition(NativeArrowSurfaceLayout.make(viewport:outer,safe:safe,occupied:[outer],heading:nil)==nil)
        }
        let portrait=CGRect(x:0,y:0,width:390,height:844)
        precondition(NativeArrowSurfaceLayout.make(viewport:portrait,safe:portrait,occupied:[],heading:nil)==nil)
        print("CITY_DEV_HUD_HOST_PASS 10 geometry fixtures, 70 original touch targets >=44pt, blocked/portrait rejected; not UIKit")
    }
}
