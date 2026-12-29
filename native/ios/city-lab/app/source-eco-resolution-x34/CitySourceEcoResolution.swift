import Foundation

/// Exact original fixed stock Eco start surface (no adaptive pressure/lens
/// relief yet). The UIKit HUD/touches retain actual point coordinates. The
/// GPU viewport is independently bounded by source scale 1.1/cap930000,
/// rather than silently rendering a 3× retina 3D surface.
enum CitySourceEcoResolution {
    struct Extent:Equatable {
        let width,height:Int
        let scale:Double
    }
    static func extent(pointsWidth w:Double,pointsHeight h:Double,nativeScale dpr:Double)->Extent? {
        guard w.isFinite,h.isFinite,dpr.isFinite,w>0,h>0,dpr>0,
              w>h,(0.4...2.6).contains(w/h),w<=16384,h<=16384,dpr<=8 else{return nil}
        let sourcePixels=sqrt(930000/(w*h))
        let maximum=min(max(1.25,dpr),min(1.1,sourcePixels))
        // Original FrameBudget starts level0/reserve0, adaptive true, no
        // wide-pass relief. level0 scale(maximum) is exactly maximum.
        let width=(w*maximum).rounded(.toNearestOrAwayFromZero),height=(h*maximum).rounded(.toNearestOrAwayFromZero)
        guard (128...4096).contains(width),(128...4096).contains(height),maximum.isFinite,maximum>0 else{return nil}
        return .init(width:Int(width),height:Int(height),scale:maximum)
    }
}
