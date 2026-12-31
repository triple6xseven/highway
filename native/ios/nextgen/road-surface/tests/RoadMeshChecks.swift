@main
enum RoadMeshChecks {
    struct Failure: Error { let why: String; init(_ why:String) {self.why=why} }
    static func main() throws {
        let road = try AfterglowRoadPilot.make()
        let cuts: [Double] = [0,64,128,168,224,288,344]
        var patches: [AfterglowRoadMeshPatch] = [], maxError = 0.0, worstS = 0.0, worstL = 0.0, probes = 0, vertexCount = 0, triangleCount = 0
        for (a,b) in zip(cuts,cuts.dropFirst()) {
            let patch = try AfterglowRoadMeshPatch.prepare(road,from:a,through:b)
            let sl = patch.stations, ll = patch.laterals, v = patch.vertices
            guard patch.indices.count == (sl.count-1)*(ll.count-1)*6 else { throw Failure("index count") }
            if let prev = patches.last {
                guard ll == prev.laterals else { throw Failure("seam breaks topology") }
                for j in ll.indices {
                    let p = prev.vertices[prev.vertices.count - ll.count + j], q = v[j]
                    guard p.height == q.height && p.normalX == q.normalX && p.normalY == q.normalY && p.normalZ == q.normalZ
                        && Double(p.station)+prev.origin == Double(q.station)+patch.origin else { throw Failure("seam attributes differ") }
                }
            }
            for i in 0..<sl.count-1 {
                for j in 0..<ll.count-1 {
                    let ix = 6*(i*(ll.count-1)+j)
                    for tri in 0...1 {
                        let iv = patch.indices[ix+3*tri..<ix+3*tri+3].map(Int.init), vv = iv.map { v[$0] }
                        let u=vv[0], w=vv[1], z=vv[2]
                        let crossY = (w.station-u.station)*(z.lateral-u.lateral) - (w.lateral-u.lateral)*(z.station-u.station)
                        guard crossY > 0 else { throw Failure("collapsed Float triangle") }
                        for (x,y) in [(0.23,0.26),(0.5,0.0),(0.0,0.5),(0.10,0.8)] {
                            let t=1-x-y
                            let s=patch.origin + x*Double(u.station) + y*Double(w.station) + t*Double(z.station)
                            let l=x*Double(u.lateral) + y*Double(w.lateral) + t*Double(z.lateral)
                            guard let h=road.sample(station:s,lateral:l)?.height else { throw Failure("triangle escapes admitted surface") }
                            let mesh=x*Double(u.height) + y*Double(w.height) + t*Double(z.height)
                            if abs(mesh-h) > maxError { maxError=abs(mesh-h); worstS=s; worstL=l }; probes += 1
                        }
                    }
                }
            }
            patches.append(patch); vertexCount+=v.count; triangleCount+=patch.indices.count/3
        }
        guard maxError < 0.0015 else { throw Failure("mesh error \(maxError)m @ \(worstS), \(worstL)") }
        do { _ = try AfterglowRoadMeshPatch.prepare(road,from:0,through:257); throw Failure("admitted unbounded patch") }
        catch AfterglowRoadMeshPatch.PreparationError.invalidInterval {}
        // A valid but very dense asset must be refused before the vertex/index buffers are created.
        var dense: [AfterglowRoadSurface.Defect] = []
        for i in 0..<80 {
            let sv: Double = Double(2+i*3)
            let lv: Double = Double(i)*0.043-2
            let d = AfterglowRoadSurface.Defect(id:UInt32(i+1),style:.repair,s:sv,l:lv,
                                                radiusS:0.3,radiusL:0.18,amplitude:0.005)
            dense.append(d)
        }
        let denseRoad = try AfterglowRoadSurface(roadID:7,halfWidth:5,crown:0,
                           knots:[.init(0,0),.init(256,0)],defects:dense)
        do { _ = try AfterglowRoadMeshPatch.prepare(denseRoad,from:0,through:256); throw Failure("exceeded vertex budget") }
        catch AfterglowRoadMeshPatch.PreparationError.budgetExceeded {}
        print("PASS \(patches.count) mesh patches; \(vertexCount) vertices; \(triangleCount) triangles; \(probes) compared contact/visible triangle points; sampled max gap \(maxError*1000) mm")
    }
}
