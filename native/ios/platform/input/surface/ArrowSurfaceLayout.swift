import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

// Logical view points throughout. Source wide anchors are used unchanged
// when they fit. This native lab packs two thumb clusters around measured
// sibling HUD rectangles and uses the existing gasLockDock preference. It
// is not a claim that the whole customizable web layout has been ported.
struct NativeArrowSurfaceLayout: Equatable {
    static let minimumTarget: CGFloat = 44
    static let obstacleLimit = 24
    let frames: [NativeArrowControl: CGRect]

    func control(at point: CGPoint) -> NativeArrowControl? {
        guard point.x.isFinite && point.y.isFinite else { return nil }
        return NativeArrowControl.allCases.first { frames[$0]?.contains(point) == true }
    }

    static func make(viewport: CGRect, safe: CGRect, occupied: [CGRect], heading: CGRect?) -> Self? {
        guard valid(viewport), valid(safe), viewport.minX == 0, viewport.minY == 0,
              viewport.width > viewport.height, viewport.width <= 32768,
              contains(viewport, safe), safe.width >= 2 * minimumTarget + 7,
              safe.height >= 2 * minimumTarget + 7, occupied.count <= obstacleLimit,
              occupied.allSatisfy({ valid($0) && contains(viewport, $0) }),
              heading.map({ valid($0) && contains(viewport, $0) }) ?? true else { return nil }
        let w = viewport.width, h = viewport.height
        var obstacles = occupied
        if let heading, !obstacles.contains(heading) { obstacles.append(heading) }
        // Same physical obstacles yield the same result regardless of the
        // order in which the controller measured its sibling views.
        obstacles.sort { a,b in
            if a.minX != b.minX { return a.minX < b.minX }
            if a.minY != b.minY { return a.minY < b.minY }
            if a.width != b.width { return a.width < b.width }
            return a.height < b.height
        }
        let standard = Sizes(arrowW:clamp(w * 0.082, 66, 112), arrowH:clamp(h * 0.14, 66, 108),
                            gasH:clamp(h * 0.16, 76, 120), actionW:clamp(w * 0.19, 88, 108),
                            actionH:clamp(h * 0.06, 45, 60))
        // Bounded compact preset only if actual sibling chrome obstructs the
        // authored size. Both keep >=44pt hit boxes and all seven controls.
        for sizes in [standard, Sizes(arrowW:56, arrowH:50, gasH:58, actionW:76, actionH:44)] {
            if let frames = pack(viewport:viewport, safe:safe, occupied:obstacles, heading:heading, size:sizes) {
                return Self(frames:frames)
            }
        }
        return nil
    }

    private struct Sizes {
        let arrowW, arrowH, gasH, actionW, actionH: CGFloat
    }
    private static let gap: CGFloat = 7
    private static func clamp(_ v: CGFloat, _ lo: CGFloat, _ hi: CGFloat) -> CGFloat { min(hi, max(lo, v)) }
    private static func valid(_ r: CGRect) -> Bool {
        [r.origin.x,r.origin.y,r.size.width,r.size.height,r.maxX,r.maxY].allSatisfy { $0.isFinite }
            && r.size.width > 0 && r.size.height > 0
    }
    private static func contains(_ outside: CGRect, _ inside: CGRect) -> Bool {
        inside.minX >= outside.minX && inside.maxX <= outside.maxX &&
        inside.minY >= outside.minY && inside.maxY <= outside.maxY
    }
    private static func conflicts(_ a: CGRect, _ b: CGRect, gap: CGFloat) -> Bool {
        a.minX < b.maxX + gap && a.maxX > b.minX - gap && a.minY < b.maxY + gap && a.maxY > b.minY - gap
    }
    private static func direct(_ control: NativeArrowControl, width: CGFloat, height: CGFloat,
                               viewport: CGRect, lane: CGRect, fallback: CGPoint) -> CGRect {
        let safe = NativeTouchSafeRect(left:Double(lane.minX),top:Double(lane.minY),
                                       right:Double(lane.maxX),bottom:Double(lane.maxY))
        let c = LandscapeArrowLayout.preferredCenter(control, width:Double(viewport.width), height:Double(viewport.height),
                        buttonWidth:Double(width), buttonHeight:Double(height), safe:safe)
        let wanted = c.map { CGPoint(x:CGFloat($0.x) - width / 2,y:CGFloat($0.y) - height / 2) } ?? fallback
        return CGRect(x:clamp(wanted.x,lane.minX,lane.maxX-width), y:clamp(wanted.y,lane.minY,lane.maxY-height),
                      width:width,height:height)
    }

    // Web steeringPair analogue: if safe-area clamp bunches anchors, keep
    // left-to-right order with a real seven-point gap, not overlapping views.
    private static func separate(_ left: inout CGRect, _ right: inout CGRect, lane: CGRect, gap: CGFloat) -> Bool {
        guard left.width + gap + right.width <= lane.width else { return false }
        guard left.maxX + gap > right.minX else { return true }
        left.origin.x = min(left.minX, lane.maxX - left.width - gap - right.width)
        right.origin.x = left.maxX + gap
        return true
    }

    private static func pack(viewport: CGRect, safe: CGRect, occupied: [CGRect], heading: CGRect?,
                             size s: Sizes) -> [NativeArrowControl: CGRect]? {
        let mid = safe.midX
        let leftLane = CGRect(x:safe.minX,y:safe.minY,width:mid-safe.minX-gap/2,height:safe.height)
        let rightLane = CGRect(x:mid+gap/2,y:safe.minY,width:safe.maxX-mid-gap/2,height:safe.height)
        guard 2*s.arrowW+gap <= min(leftLane.width,rightLane.width),
              2*s.actionW+8 <= rightLane.width,
              s.gasH+s.actionH+8 <= rightLane.height else { return nil }
        let lowY = safe.maxY - s.arrowH
        var left = direct(.left,width:s.arrowW,height:s.arrowH,viewport:viewport,lane:leftLane,
                          fallback:CGPoint(x:leftLane.minX,y:lowY))
        var right = direct(.right,width:s.arrowW,height:s.arrowH,viewport:viewport,lane:leftLane,
                           fallback:CGPoint(x:leftLane.minX+s.arrowW+gap,y:lowY))
        guard separate(&left,&right,lane:leftLane,gap:gap),
              let steer = dockGroup([.left:left,.right:right], lane:leftLane, occupied:occupied) else { return nil }
        let gasBottom = safe.maxY-s.gasH
        var gas = direct(.gas,width:s.arrowW,height:s.gasH,viewport:viewport,lane:rightLane,
                         fallback:CGPoint(x:rightLane.maxX-s.arrowW,y:gasBottom))
        var brake = direct(.brake,width:s.arrowW,height:s.arrowH,viewport:viewport,lane:rightLane,
                           fallback:CGPoint(x:gas.minX-s.arrowW-gap,y:lowY))
        guard separate(&brake,&gas,lane:rightLane,gap:gap) else { return nil }
        let rowTop = min(brake.minY,gas.minY)-8-s.actionH
        var nitro = direct(.nitro,width:s.actionW,height:s.actionH,viewport:viewport,lane:rightLane,
                          fallback:CGPoint(x:rightLane.maxX-s.actionW,y:rowTop))
        var hand = direct(.handbrake,width:s.actionW,height:s.actionH,viewport:viewport,lane:rightLane,
                          fallback:CGPoint(x:nitro.minX-s.actionW-8,y:rowTop))
        let top = min(min(hand.minY,nitro.minY),rowTop)
        // Same source second-row preference. If row/viewport needs a shift,
        // dock the entire right cluster, preserving thumb-relative geometry.
        hand.origin.y = top; nitro.origin.y = top
        hand.origin.x = max(rightLane.minX,min(hand.minX,nitro.minX-hand.width-8))
        guard separate(&hand,&nitro,lane:rightLane,gap:8),
              let pedals = dockGroup([.gas:gas,.brake:brake,.handbrake:hand,.nitro:nitro],
                                     lane:rightLane, occupied:occupied + NativeArrowControl.allCases.compactMap { steer[$0] }) else { return nil }
        var frames = steer.merging(pedals) { a,_ in a }
        let reserved = occupied + NativeArrowControl.allCases.compactMap { frames[$0] }
        guard let lock = dockGasLock(width:s.actionW,height:s.actionH,safe:safe,occupied:reserved,
                                    heading:heading,reference:viewport.width*0.205-s.actionW/2) else { return nil }
        frames[.gasLock] = lock
        return certified(frames,safe:safe,occupied:occupied) ? frames : nil
    }

    // Nearest clear location of a *whole cluster*. Its bounding rectangle
    // is conservative: no sibling HUD can slip through its internal gap.
    // Candidate boundaries follow the deterministic source meterDock grid.
    private static func dockGroup(_ frames: [NativeArrowControl:CGRect], lane: CGRect,
                                  occupied: [CGRect]) -> [NativeArrowControl:CGRect]? {
        let ordered = NativeArrowControl.allCases.compactMap { frames[$0] }
        guard let first = ordered.first else { return nil }
        let box = ordered.dropFirst().reduce(first) { $0.union($1) }
        guard let dest = nearest(box,safe:lane,occupied:occupied,gap:gap) else { return nil }
        return frames.mapValues { $0.offsetBy(dx:dest.minX-box.minX,dy:dest.minY-box.minY) }
    }

    // Port of src/drive-docks.js gasLockDock using the actual native heading
    // plate as the card. Only the live lab requests this dedicated control;
    // its latch remains OFF until an actual completed source swipe.
    static func dockGasLock(width: CGFloat, height: CGFloat, safe: CGRect, occupied: [CGRect],
                                    heading: CGRect?, reference: CGFloat) -> CGRect? {
        let band = CGRect(x:safe.minX,y:safe.minY,width:safe.width,
                          height:min(safe.height,max(3*height+gap,safe.height*0.35)))
        let desired = CGRect(x:max(safe.minX,reference,(heading?.maxX ?? 0)+(heading == nil ? 0 : gap)),
                             y:safe.minY,width:width,height:height)
        let first = CGRect(x:band.minX,y:band.minY,width:band.width,height:min(band.height,height))
        if let exact = nearest(desired,safe:first,occupied:occupied,gap:gap) { return exact }
        let next = CGRect(x:safe.minX,y:heading.map { $0.maxY+gap } ?? safe.minY,width:width,height:height)
        return nearest(next,safe:band,occupied:occupied,gap:gap) ?? nearest(desired,safe:safe,occupied:occupied,gap:2)
    }

    private static func nearest(_ wanted: CGRect, safe: CGRect, occupied: [CGRect], gap: CGFloat) -> CGRect? {
        let minX=safe.minX,maxX=safe.maxX-wanted.width,minY=safe.minY,maxY=safe.maxY-wanted.height
        guard minX<=maxX && minY<=maxY else { return nil }
        let px=clamp(wanted.minX,minX,maxX),py=clamp(wanted.minY,minY,maxY)
        func at(_ x: CGFloat,_ y: CGFloat) -> CGRect { CGRect(x:x,y:y,width:wanted.width,height:wanted.height) }
        func clear(_ r: CGRect) -> Bool { !occupied.contains { conflicts(r,$0,gap:gap) } }
        if clear(at(px,py)) { return at(px,py) }
        var xs=[px,minX,maxX],ys=[py,minY,maxY]
        for r in occupied {
            xs.append(clamp(r.minX-wanted.width-gap,minX,maxX)); xs.append(clamp(r.maxX+gap,minX,maxX))
            ys.append(clamp(r.minY-wanted.height-gap,minY,maxY)); ys.append(clamp(r.maxY+gap,minY,maxY))
        }
        func unique(_ a: [CGFloat]) -> [CGFloat] {
            var seen=Set<CGFloat>(); return a.filter { seen.insert($0).inserted }
        }
        let uniqueY=unique(ys)
        var best: CGRect?,score=CGFloat.infinity
        for x in unique(xs) {
            let dx=abs(x-wanted.minX)
            for y in uniqueY {
                let cost=dx+abs(y-wanted.minY)
                guard cost<score, clear(at(x,y)) else { continue }
                best=at(x,y); score=cost
            }
        }
        return best
    }

    private static func certified(_ frames: [NativeArrowControl:CGRect],safe: CGRect,occupied: [CGRect]) -> Bool {
        let boxes=NativeArrowControl.allCases.compactMap { frames[$0] }
        guard boxes.count==NativeArrowControl.allCases.count else { return false }
        for (i,r) in boxes.enumerated() {
            guard valid(r), contains(safe,r), r.width>=minimumTarget,r.height>=minimumTarget,
                  !occupied.contains(where:{conflicts(r,$0,gap:0)}),
                  !boxes.dropFirst(i+1).contains(where:{conflicts(r,$0,gap:0)}) else { return false }
        }
        return true
    }
}
