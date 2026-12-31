// Road-space authoring contract, deliberately independent of Metal and vehicle dynamics.
struct AfterglowRoadSurface: Sendable {
    enum SurfaceError: Error, Equatable { case invalidProfile, invalidKnot, invalidGrade, invalidDefect, overlappingDefects }
    enum Run: UInt8, Sendable { case street = 1, engineeredRamp = 2 }
    enum Wear: UInt8, Sendable { case pothole = 1, repair = 2 }
    struct Knot: Sendable {
        let s, height, grade, bank: Double // metres, metres, dy/ds, dy/dl
        let outgoing: Run
        init(_ s: Double, _ height: Double, grade: Double = 0, bank: Double = 0, outgoing: Run = .street) {
            self.s = s; self.height = height; self.grade = grade; self.bank = bank; self.outgoing = outgoing
        }
    }
    struct Defect: Sendable {
        let id: UInt32 // permanent within this road; not a tile index
        let style: Wear
        let s, l, radiusS, radiusL, amplitude: Double // amplitude is signed vertical displacement in metres
    }
    struct Sample: Sendable, Equatable {
        let roadID: UInt32
        let run: Run
        let wearID: UInt32?
        let height, dhds, dhdl: Double
        // Unit normal in offset-chart coordinates (l, up, s), NOT an untransformed world normal.
        var chartUnitNormal: SIMD3<Double> {
            let v = SIMD3(-dhdl, 1, -dhds)
            return v / (1 + dhdl*dhdl + dhds*dhds).squareRoot()
        }
        // Curved horizontal centreline: metric = 1 - curvature * lateral,
        // with N' = -curvature*T. Divide station gradient by this metric before rotating to world.
        func roadFrameUnitNormal(stationMetric m: Double) -> SIMD3<Double>? {
            guard m.isFinite, (0.25...4).contains(m) else { return nil }
            let grade = dhds / m
            return SIMD3(-dhdl, 1, -grade) / (1 + dhdl*dhdl + grade*grade).squareRoot()
        }
    }
    private struct Span: Sendable {
        let a, b: Knot
        let length: Double
    }
    static let schemaVersion: UInt8 = 1
    let roadID: UInt32
    let halfWidth, crown, start, end: Double
    private let spans: [Span], wear: [Defect]

    init(roadID: UInt32, halfWidth: Double, crown: Double, knots: [Knot], defects: [Defect]) throws {
        guard roadID != 0, (1.5...20).contains(halfWidth), (0...0.045).contains(crown),
              (2...256).contains(knots.count), defects.count <= 256 else { throw SurfaceError.invalidProfile }
        var spans: [Span] = []
        for (i,k) in knots.enumerated() {
            guard k.s.isFinite, abs(k.s) <= 1_000_000, k.height.isFinite, abs(k.height) <= 8000,
                  k.grade.isFinite, abs(k.grade) <= 0.24, k.bank.isFinite, abs(k.bank) <= 0.12 else {
                throw SurfaceError.invalidKnot
            }
            if i == 0 { continue }
            let a = knots[i-1], length = k.s - a.s
            guard (2...2000).contains(length) else { throw SurfaceError.invalidKnot }
            // Quintic Bezier's grade curve has control grades [a.g,a.g,m,k.g,k.g].
            // Its convex hull and the analytic bank derivative bound certify *the entire span*.
            let middle = 5*(k.height-a.height)/length - 2*(a.grade+k.grade)
            let maxG = max(abs(middle), max(abs(a.grade), abs(k.grade)))
            guard maxG + halfWidth*1.875*abs(k.bank-a.bank)/length <= 0.24 else { throw SurfaceError.invalidGrade }
            spans.append(.init(a:a,b:k,length:length))
        }
        let start = knots[0].s, end = knots[knots.count-1].s
        var ids = Set<UInt32>()
        for (i,d) in defects.enumerated() {
            // The analytic maximum of |d(1-u²)^3/du| is 96/(25√5) < 1.72.
            guard d.id != 0, ids.insert(d.id).inserted, d.s.isFinite, d.l.isFinite,
                  (0.15...4).contains(d.radiusS), (0.12...4).contains(d.radiusL),
                  d.s-d.radiusS >= start, d.s+d.radiusS <= end, abs(d.l)+d.radiusL <= halfWidth,
                  d.amplitude != 0, (d.style == .pothole ? -0.045...0.0 : 0.0...0.012).contains(d.amplitude),
                  1.72*abs(d.amplitude) <= 0.16*min(d.radiusS, d.radiusL) else { throw SurfaceError.invalidDefect }
            // Non-overlapping interiors bound cumulative depth/slope; touching edges are C2.
            for j in 0..<i where abs(d.s-defects[j].s) < d.radiusS+defects[j].radiusS
                                && abs(d.l-defects[j].l) < d.radiusL+defects[j].radiusL {
                throw SurfaceError.overlappingDefects
            }
        }
        self.roadID = roadID; self.halfWidth = halfWidth; self.crown = crown
        self.start = start; self.end = end; self.spans = spans
        self.wear = defects.sorted { $0.s == $1.s ? $0.id < $1.id : $0.s < $1.s }
    }

    /// The ONE sampler for wheel support, mesh vertices, and visual surface normals.
    /// No state, allocations, per-tile seeds or dependence on speed/dt. Failed admission is not a flat fallback.
    func sample(station s: Double, lateral l: Double) -> Sample? {
        guard s.isFinite, l.isFinite, s >= start, s <= end, abs(l) <= halfWidth else { return nil }
        var lo = 0, hi = spans.count-1
        while lo < hi {
            let mid = lo + (hi-lo)/2
            if s >= spans[mid].b.s { lo = mid+1 } else { hi = mid }
        }
        let p = spans[lo], t = (s-p.a.s)/p.length, v = 1-t
        // Quintic Hermite: exact endpoint height, grade, zero second derivatives.
        let w = t*t*t*(10 + t*(-15 + 6*t)), dw = 30*t*t*v*v
        let dh = p.b.height-p.a.height
        let a = p.a.grade, b = p.b.grade
        // Tangent bases with zero endpoint curvature: t - 6t³ + 8t⁴ - 3t⁵ and -4t³ + 7t⁴ - 3t⁵.
        let ha = t*v*v*v*(1+3*t), hb = -v*t*t*t*(1+3*v)
        let da = v*v*(1+2*t-15*t*t), db = t*t*(1+2*v-15*v*v)
        let bankDelta = p.b.bank-p.a.bank, bank = p.a.bank+bankDelta*w
        var h = p.a.height + dh*w + p.length*(a*ha + b*hb) + bank*l - crown*l*l/(2*halfWidth)
        var gs = (dh+bankDelta*l)*dw/p.length + a*da + b*db
        var gl = bank-crown*l/halfWidth
        var id: UInt32? = nil
        // Authored support radius <= 4m. Binary seek, then inspect only nearby feature centres.
        lo = 0; hi = wear.count
        while lo < hi {
            let mid = lo + (hi-lo)/2
            if wear[mid].s < s-4 { lo = mid+1 } else { hi = mid }
        }
        while lo < wear.count {
            let d = wear[lo]; if d.s > s+4 { break }; lo += 1
            let u = (s-d.s)/d.radiusS, v = (l-d.l)/d.radiusL
            let left = 1-(u*u + v*v)
            if left <= 0 { continue }
            let k = d.amplitude*left*left
            h += k*left; gs -= 6*k*u/d.radiusS; gl -= 6*k*v/d.radiusL
            id = d.id; break
        }
        return .init(roadID:roadID, run:p.a.outgoing, wearID:id, height:h, dhds:gs, dhdl:gl)
    }
}

extension AfterglowRoadSurface {
    // Asset preparation only; iteration never copies an authored feature array into a frame.
    func forEachSpan(_ body: (Double, Double, Double, Double) -> Void) {
        for p in spans {
            let middle = 5*(p.b.height-p.a.height)/p.length - 2*(p.a.grade+p.b.grade)
            let db = abs(p.b.bank-p.a.bank)
            // Bound |d²h/ds²| by cubic Bezier derivative-control hull and quintic bank''.
            let k = 4*max(abs(middle-p.a.grade),abs(p.b.grade-middle))/p.length
                  + 5.78*halfWidth*db/(p.length*p.length)
            body(p.a.s,p.b.s,k,1.875*db/p.length)
        }
    }
    func forEachDefect(_ body: (Defect) -> Void) {
        for defect in wear { body(defect) }
    }
}
