/// Prepared local-space mesh. Upload once per tile/revision; never run preparation inside draw callbacks.
/// The declared triangulation addresses the same contact profile without oversampling an entire road at pothole scale.
struct AfterglowRoadMeshPatch: Sendable {
    enum PreparationError: Error { case invalidInterval, budgetExceeded, invalidSample }
    struct Vertex: Sendable {
        let lateral, height, station: Float // station relative to this patch for precision
        let normalX, normalY, normalZ: Float // raw chart normal; apply curve metric where applicable
    }
    let origin: Double, stations: [Double], laterals: [Double]
    let vertices: [Vertex], indices: [UInt16]
    static func prepare(_ road: AfterglowRoadSurface, from a: Double, through b: Double) throws -> Self {
        guard a.isFinite, b.isFinite, a >= road.start, b <= road.end, a < b, b-a <= 256 else {
            throw PreparationError.invalidInterval
        }
        var s = [a,b], l = [-road.halfWidth,road.halfWidth]
        // Road-global grid; both copies of a tile edge have strictly identical lateral vertices.
        func divisions(_ length: Double, _ maxStep: Double) -> Int {
            let q = length/maxStep, n = Int(q)
            return max(1, n + (Double(n) < q ? 1 : 0))
        }
        let maxL = road.crown > 0 ? min(1.0,(0.0032*road.halfWidth/road.crown).squareRoot()) : 1.0
        let nL = divisions(road.halfWidth,maxL)
        for i in -nL...nL { l.append(road.halfWidth*(Double(i)/Double(nL))) }
        // Refine sharp crests/bank transitions, NOT every flat metre to the smallest feature resolution.
        road.forEachSpan { start,end,k,mix in
            guard start < b && end > a else { return }
            let hCurve = k > 0 ? (0.0052/k).squareRoot() : 3
            let hMix = mix > 0 ? 0.002/(mix*maxL) : 3
            let n = divisions(end-start,min(3,min(hCurve,hMix)))
            // Authoring bounds cap each span. Do not iterate outside the visible patch.
            let i0 = max(0,Int(Double(n)*(max(start,a)-start)/(end-start))-1)
            let i1 = min(n,Int(Double(n)*(min(end,b)-start)/(end-start))+1)
            for i in i0...i1 {
                let key = i == n ? end : start+(end-start)*(Double(i)/Double(n))
                if key > a && key < b { s.append(key) }
            }
        }
        road.forEachDefect { d in
            for i in -8...8 {
                let t = Double(i)/8, sv = d.s + d.radiusS*t, lv = d.l + d.radiusL*t
                if sv > a && sv < b { s.append(sv) }
                if lv > -road.halfWidth && lv < road.halfWidth { l.append(lv) }
            }
        }
        func unique(_ keys: [Double], origin: Double, end: Double) -> [Double] {
            var out: [Double] = []
            for key in keys.sorted() {
                if let last = out.last, Float(last-origin) == Float(key-origin) {
                    if key == end { out[out.count-1] = end }
                } else { out.append(key) }
            }
            return out
        }
        s = unique(s,origin:a,end:b); l = unique(l,origin:0,end:road.halfWidth)
        guard s.count >= 2 && l.count >= 2 else { throw PreparationError.invalidInterval }
        let count = s.count*l.count
        guard count <= 16_384 else { throw PreparationError.budgetExceeded }
        var vertices: [Vertex] = [], indices: [UInt16] = []
        vertices.reserveCapacity(count); indices.reserveCapacity((s.count-1)*(l.count-1)*6)
        for (row,sv) in s.enumerated() {
            for (col,lv) in l.enumerated() {
                guard let p = road.sample(station:sv,lateral:lv) else { throw PreparationError.invalidSample }
                let n = p.chartUnitNormal
                vertices.append(.init(lateral:Float(lv),height:Float(p.height),station:Float(sv-a),
                                      normalX:Float(n.x),normalY:Float(n.y),normalZ:Float(n.z)))
                if row > 0 && col > 0 {
                    let i = UInt16(row*l.count+col), stride = UInt16(l.count)
                    let bl = i-stride-1, br = i-stride, tl = i-1, tr = i
                    indices.append(bl); indices.append(tl); indices.append(br)
                    indices.append(br); indices.append(tl); indices.append(tr)
                }
            }
        }
        return .init(origin:a,stations:s,laterals:l,vertices:vertices,indices:indices)
    }
}
