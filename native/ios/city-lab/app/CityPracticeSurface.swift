#if canImport(UIKit) && canImport(Metal)
import UIKit
import Metal
import QuartzCore

struct CityPracticeDrawableExtent:Equatable {
    let width,height:Int
    let scale:CGFloat
}

/// Passive view only. The stage (not this layer/view) owns nextDrawable,
/// command buffers, presentation and completion. No second display clock.
@MainActor final class CityPracticeSurface:UIView {
    override class var layerClass:AnyClass {CAMetalLayer.self}
    var metalLayer:CAMetalLayer {layer as! CAMetalLayer}
    init(device:MTLDevice) {
        super.init(frame:.zero)
        isUserInteractionEnabled=false;isAccessibilityElement=false;isOpaque=true
        backgroundColor = .black
        metalLayer.device=device;metalLayer.pixelFormat = .bgra8Unorm_srgb
        metalLayer.colorspace=CGColorSpace(name:CGColorSpace.sRGB)
        metalLayer.framebufferOnly=true;metalLayer.maximumDrawableCount=3
        metalLayer.allowsNextDrawableTimeout=true;metalLayer.presentsWithTransaction=false
    }
    required init?(coder:NSCoder){return nil}
    func measuredExtent(in root:UIView)->CityPracticeDrawableExtent? {
        guard superview===root,let window=root.window,self.window===window,
              !isHidden,alpha>=0.01,bounds.origin == .zero,
              CityPracticeLayout.equal(convert(bounds,to:root),root.bounds),bounds.width>bounds.height else{return nil}
        let scale=window.screen.nativeScale,w=bounds.width*scale,h=bounds.height*scale
        guard scale.isFinite,scale>0,w.isFinite,h.isFinite,(128...16384).contains(w),(128...16384).contains(h) else{return nil}
        let width=Int(w.rounded()),height=Int(h.rounded())
        guard (0.4...2.6).contains(Double(width)/Double(height)) else{return nil}
        return .init(width:width,height:height,scale:scale)
    }
    /// The enclosing adapter invokes only when no exact old GPU command
    /// remains pending. Depth matches the actual integer drawable pixels.
    func configure(_ extent:CityPracticeDrawableExtent,device:MTLDevice)->MTLTexture? {
        guard metalLayer.device===device,metalLayer.pixelFormat == .bgra8Unorm_srgb,metalLayer.allowsNextDrawableTimeout else{return nil}
        let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:extent.width,height:extent.height,mipmapped:false)
        desc.usage = .renderTarget;desc.storageMode = .private;desc.sampleCount=1
        guard let depth=device.makeTexture(descriptor:desc) else{return nil}
        contentScaleFactor=extent.scale;metalLayer.contentsScale=extent.scale
        metalLayer.drawableSize=CGSize(width:CGFloat(extent.width),height:CGFloat(extent.height))
        guard metalLayer.drawableSize.width==CGFloat(depth.width),metalLayer.drawableSize.height==CGFloat(depth.height),
              depth.device===device,depth.pixelFormat == .depth32Float,depth.sampleCount==1,depth.usage.contains(.renderTarget) else{return nil}
        return depth
    }
    func detachAfterDrain(){metalLayer.device=nil;removeFromSuperview()}
}

/// Read the actually attached, complete visible sibling HUD and real safe
/// area. Reuse NativeArrowTouchSurface's existing certified control-layout
/// solver; this is only City-specific attachment/measurement, not another
/// layout algorithm or caller-supplied hit rectangles.
@MainActor struct CityPracticeLayout:Equatable {
    let extent:CityPracticeDrawableExtent
    let bounds,rootBounds,margins,safe:CGRect
    let localInsets,windowInsets:UIEdgeInsets
    let obstacles:[CGRect]
    let heading:CGRect?
    static func equal(_ a:CGRect,_ b:CGRect)->Bool {
        abs(a.minX-b.minX)<0.5 && abs(a.minY-b.minY)<0.5 && abs(a.width-b.width)<0.5 && abs(a.height-b.height)<0.5
    }
    private static func valid(_ r:CGRect)->Bool {!r.isNull && !r.isInfinite && [r.minX,r.minY,r.width,r.height].allSatisfy{$0.isFinite} && r.width>0 && r.height>0}
    private static func visible(_ v:UIView)->Bool {!v.isHidden && v.alpha>=0.01}
    static func measure(root:UIView,surface:CityPracticeSurface,controls:NativeArrowTouchSurface,occupiedHUD:[UIView],heading:UIView?)->Self? {
        guard let window=root.window,controls.window===window,controls.superview===root,!controls.isHidden,controls.alpha>=0.01,controls.isUserInteractionEnabled,controls.bounds.origin == .zero,
              equal(controls.convert(controls.bounds,to:root),root.bounds),let extent=surface.measuredExtent(in:root),
              let surfaceIndex=root.subviews.firstIndex(where:{$0===surface}),let controlsIndex=root.subviews.firstIndex(where:{$0===controls}),surfaceIndex<controlsIndex else{return nil}
        let local=root.safeAreaInsets,outer=window.safeAreaInsets
        let insets=UIEdgeInsets(top:max(local.top,outer.top)+8,left:max(local.left,outer.left)+12,bottom:max(local.bottom,outer.bottom)+8,right:max(local.right,outer.right)+12)
        let rootSafe=root.layoutMarginsGuide.layoutFrame.intersection(root.bounds.inset(by:insets)),safe=root.convert(rootSafe,to:controls)
        guard valid(rootSafe),valid(safe) else{return nil}
        var declared=occupiedHUD
        if let heading,!declared.contains(where:{$0===heading}){declared.append(heading)}
        guard declared.count<=NativeArrowSurfaceLayout.obstacleLimit,
              root.subviews.filter({$0 !== controls && $0 !== surface && visible($0)}).allSatisfy({v in declared.contains(where:{$0===v})}) else{return nil}
        var seen=Set<ObjectIdentifier>(),boxes:[CGRect]=[];var head:CGRect?
        for view in declared {
            guard view !== root,view !== surface,view !== controls,view.superview===root,view.window===window else{return nil}
            guard seen.insert(ObjectIdentifier(view)).inserted,visible(view) else{continue}
            guard let index=root.subviews.firstIndex(where:{$0===view}),index>controlsIndex else{return nil}
            let box=view.convert(view.bounds,to:controls);guard valid(box)else{return nil}
            boxes.append(box);if view===heading{head=box}
        }
        return .init(extent:extent,bounds:controls.bounds,rootBounds:root.bounds,margins:root.layoutMarginsGuide.layoutFrame,safe:safe,
                     localInsets:local,windowInsets:outer,obstacles:boxes,heading:head)
    }
    func stillAttached(root:UIView,surface:CityPracticeSurface,controls:NativeArrowTouchSurface)->Bool {
        guard let window=root.window,controls.superview===root,controls.window===window,controls.bounds==bounds,
              Self.equal(controls.convert(controls.bounds,to:root),rootBounds),root.bounds==rootBounds,
              root.layoutMarginsGuide.layoutFrame==margins,root.safeAreaInsets==localInsets,window.safeAreaInsets==windowInsets,
              surface.measuredExtent(in:root)==extent else{return false}
        return true
    }
}
#endif
