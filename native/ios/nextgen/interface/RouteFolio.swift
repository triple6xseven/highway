import Foundation

/// Route Folio: an editorial route book, not another neon-card dashboard.
/// All geometry is in landscape view points, not render pixels. Never used per frame.
enum RouteFolio {
    struct Ink: Equatable {
        let r, g, b: UInt8
        init(_ r: UInt8, _ g: UInt8, _ b: UInt8) { self.r = r; self.g = g; self.b = b }
    }
    static let asphalt = Ink(20, 27, 31), paper = Ink(242, 235, 215)
    static let pencil = Ink(170, 184, 181), ember = Ink(255, 171, 106)
    static let rule = Ink(73, 84, 84)
    enum Reading: Equatable { case paired, single }
    struct Page: Equatable {
        let reading: Reading
        let columns: Int
        /// Leading ledger and trailing route list in safe-area coordinates. In
        /// single flow the owner puts both in a single vertical scroll view.
        let ledgerWidth: CGFloat
    }
    static func page(width: CGFloat, height: CGFloat, scale: Double, accessibility: Bool) -> Page {
        guard width.isFinite, height.isFinite, scale.isFinite,
              width >= 600, height >= 280, width > height, (0.8...1.1).contains(scale),
              !accessibility else { return Page(reading: .single, columns: 1, ledgerWidth: 0) }
        let ledger = min(296, max(188, (width * 0.30).rounded(.down)))
        let routeWidth = width - ledger - 36
        return Page(reading: .paired, columns: routeWidth >= 2 * CGFloat(235 * scale) + 10 ? 2 : 1,
                    ledgerWidth: ledger)
    }
    enum Step: Int { case previous = -1, next = 1 }
    /// IDs are authored choices, not arithmetic part codes. Never synthesize
    /// absent IDs or normalize unknown saved parts into stock. Wrap at ends.
    static func neighbor<ID: Hashable>(in ids: [ID], current: ID, toward: Step) -> ID? {
        guard ids.count > 1, ids.count <= 64, Set(ids).count == ids.count,
              let i = ids.firstIndex(of: current) else { return nil }
        return ids[(i + ids.count + toward.rawValue) % ids.count]
    }

    struct Instruments: Equatable { let radio, recovery, ping: CGRect }
    /// An opt-in default, never an editor layout or authority for driving.
    /// Call *after* original arrows, gas/lock, speedometer and other occupied
    /// rectangles are measured. Return nil atomically if no usable fit exists;
    /// do not hide or reposition existing controls. The speedometer is opaque.
    static func instruments(safe: CGRect, steering: CGRect, occupied: [CGRect]) -> Instruments? {
        func valid(_ r: CGRect) -> Bool {
            [r.origin.x,r.origin.y,r.width,r.height,r.maxX,r.maxY].allSatisfy(\.isFinite)
                && r.size.width > 0 && r.size.height > 0
        }
        guard valid(safe), safe.width > safe.height, safe.width <= 4096, safe.height <= 2048,
              occupied.count <= 40, occupied.allSatisfy(valid), valid(steering), safe.contains(steering),
              steering.midX < safe.midX else { return nil }
        var taken = occupied + [steering]
        func reserve(_ candidates: [CGRect]) -> CGRect? {
            guard let r = candidates.first(where: { r in
                safe.contains(r) && !taken.contains(where: {
                    $0.insetBy(dx: -6, dy: -6).intersects(r)
                })
            }) else { return nil }
            taken.append(r); return r
        }
        let edge: CGFloat = 7, gap: CGFloat = 8, touch: CGFloat = 44
        let resetY = steering.minY - gap - touch
        let resetX = max(safe.minX + edge, min(steering.midX - touch / 2, safe.midX - touch - edge))
        guard let recovery = reserve([0, -49, 49].map {
            CGRect(x: resetX + $0,y:resetY,width:touch,height:touch)
        }) else { return nil }
        // Keep the entire radio inside the lower-right reach zone. Do not send
        // it to the top when the lower deck is full or cover a pedal.
        let rw = min(144, max(98, (safe.width * 0.16).rounded(.down)))
        var candidates: [CGRect] = []
        let maxX = safe.maxX - edge - rw, minX = safe.midX + gap
        for row in 0..<2 {
            let y = safe.maxY - edge - touch - CGFloat(row) * (touch + gap)
            var x = maxX
            while x >= minX {
                candidates.append(CGRect(x:x,y:y,width:rw,height:touch)); x -= 8
            }
        }
        guard let radio = reserve(candidates) else { return nil }
        let pingW: CGFloat = 60, top = safe.minY + edge
        let ps = [safe.maxX - edge - pingW,safe.midX - pingW/2,safe.minX + edge]
        guard let ping = reserve(ps.map { CGRect(x:$0,y:top,width:pingW,height:touch) }) else { return nil }
        return Instruments(radio:radio,recovery:recovery,ping:ping)
    }
}
