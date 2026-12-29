import Foundation

/// Layout is computed from the actual board frame, not an assumed screen
/// percentage. Keep the original display density, safe area and landscape
/// gameplay dimensions; a smaller preview is a real smaller viewport,
/// never a different quality preset. No GPU or UI ownership here.
struct NativeGarageLandscapePreview:Equatable {
    let root,safe,panel,preview,toolbar:CGRect
    let extent:CitySourceEcoResolution.Extent
    private static let gap:CGFloat=8, toolbarHeight:CGFloat=44
    private static func valid(_ r:CGRect)->Bool {
        !r.isNull && !r.isInfinite && [r.minX,r.minY,r.width,r.height].allSatisfy(\.isFinite) &&
        r.width>0 && r.height>0
    }
    private static func inside(_ r:CGRect,_ outer:CGRect)->Bool {
        r.minX>=outer.minX-0.01 && r.maxX<=outer.maxX+0.01 &&
        r.minY>=outer.minY-0.01 && r.maxY<=outer.maxY+0.01
    }
    private static func near(_ a:CGFloat,_ b:CGFloat)->Bool {abs(a-b)<=0.5}
    static func measure(root:CGRect,safe:CGRect,panel:CGRect,nativeScale:Double)->Self? {
        guard valid(root),valid(safe),valid(panel),root.origin == .zero,root.width>root.height,
              inside(safe,root),inside(panel,safe),near(panel.maxX,safe.maxX),
              near(panel.minY,safe.minY),near(panel.maxY,safe.maxY),
              panel.width>=299.5,panel.width<=600.5,
              let source=CitySourceEcoResolution.extent(pointsWidth:Double(root.width),
                                                        pointsHeight:Double(root.height),nativeScale:nativeScale)
        else{return nil}
        // A 44pt toolbar is for orbit/retry/status, outside the actual scene.
        // Panel is measured after Auto Layout, including min/max width and
        // real device safe area. No touch layer can straddle these regions.
        let x=safe.minX+gap,w=panel.minX-gap-x
        let y=safe.minY+gap,b=safe.maxY-gap-toolbarHeight-gap
        guard w>=128,b-y>=128 else{return nil}
        let preview=CGRect(x:x,y:y,width:w,height:b-y)
        let toolbar=CGRect(x:x,y:b+gap,width:w,height:toolbarHeight)
        let pw=(Double(preview.width)*source.scale).rounded(.toNearestOrAwayFromZero)
        let ph=(Double(preview.height)*source.scale).rounded(.toNearestOrAwayFromZero)
        // The entire application stays landscape; its left preview can be
        // portrait. The same original Chase projection supports .4...2.6.
        guard (128...4096).contains(pw),(128...4096).contains(ph),
              (0.4...2.6).contains(pw/ph),pw*ph<=Double(source.width*source.height),
              inside(preview,safe),inside(toolbar,safe),
              !preview.intersects(panel),!toolbar.intersects(panel),!preview.intersects(toolbar)
        else{return nil}
        return .init(root:root,safe:safe,panel:panel,preview:preview,toolbar:toolbar,
                     extent:.init(width:Int(pw),height:Int(ph),scale:source.scale))
    }

    /// Reject stale surface placement, changed safe area, a panel moved by
    /// Auto Layout, or a stale drawable extent. Never certify the driving
    /// controls on this render-only layout.
    func matches(root:CGRect,safe:CGRect,panel:CGRect,surface:CGRect,drawableWidth:Int,drawableHeight:Int,nativeScale:Double)->Bool {
        guard Self.measure(root:root,safe:safe,panel:panel,nativeScale:nativeScale)==self else{return false}
        return Self.near(surface.minX,preview.minX) && Self.near(surface.minY,preview.minY) &&
            Self.near(surface.width,preview.width) && Self.near(surface.height,preview.height) &&
            drawableWidth==extent.width && drawableHeight==extent.height
    }
}
#if canImport(UIKit) && canImport(Metal)
import UIKit
import Metal
import QuartzCore

/// Actual UIKit attachment binder used by the future existing controller.
/// It cannot acquire a drawable or configure/replace the actual Stage GPU
/// resource. The adapter may apply the measured rect/extent only after
/// its shared command ledger and Stage both report no submitted flight.
@MainActor enum NativeGaragePreviewAttachment {
    static func measure(root:UIView,panel:UIView)->NativeGarageLandscapePreview? {
        guard let window=root.window,panel.superview===root,panel.window===window,
              !root.isHidden,root.alpha>=0.01,!panel.isHidden,panel.alpha>=0.01,
              panel.bounds.origin == .zero else{return nil}
        return .measure(root:root.bounds,safe:root.safeAreaLayoutGuide.layoutFrame,
                        panel:panel.convert(panel.bounds,to:root),nativeScale:Double(window.screen.nativeScale))
    }
    static func matches(_ admitted:NativeGarageLandscapePreview,root:UIView,panel:UIView,surface:UIView,
                        layer:CAMetalLayer,depth:MTLTexture)->Bool {
        guard let window=root.window,surface.superview===root,surface.window===window,
              surface.layer===layer,!surface.isHidden,surface.alpha>=0.01,surface.bounds.origin == .zero,
              let a=root.subviews.firstIndex(where:{$0===surface}),
              let b=root.subviews.firstIndex(where:{$0===panel}),a<b,
              measure(root:root,panel:panel)==admitted,let device=layer.device,
              depth.device===device,depth.width==admitted.extent.width,depth.height==admitted.extent.height,
              depth.pixelFormat == .depth32Float,depth.sampleCount==1,depth.usage.contains(.renderTarget),
              layer.drawableSize==CGSize(width:CGFloat(depth.width),height:CGFloat(depth.height)),
              abs(Double(layer.contentsScale)-admitted.extent.scale)<1e-8 else{return false}
        return admitted.matches(root:root.bounds,safe:root.safeAreaLayoutGuide.layoutFrame,
                                panel:panel.convert(panel.bounds,to:root),surface:surface.convert(surface.bounds,to:root),
                                drawableWidth:depth.width,drawableHeight:depth.height,nativeScale:Double(window.screen.nativeScale))
    }
}
#endif
