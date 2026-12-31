@main
enum RoadSurfaceChecks {
    typealias R = AfterglowRoadSurface
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    static func main() throws {
        var assertions = 0
        func check(_ ok: Bool, _ why: @autoclosure ()->String) throws {
            if !ok { throw Failure(why()) }
            assertions += 1
        }
        let profile = try AfterglowRoadPilot.make(), clean = try AfterglowRoadPilot.make(wearEnabled:false)
        func at(_ s: Double, _ l: Double = 0, _ p: R? = nil) throws -> R.Sample {
            guard let p = (p ?? profile).sample(station:s,lateral:l) else { throw Failure("unexpected domain refusal: \(s),\(l)") }
            return p
        }
        func approx(_ a: Double, _ b: Double, _ limit: Double, _ msg: String) throws {
            try check(a.isFinite && b.isFinite && abs(a-b) <= limit,"\(msg): \(a) vs \(b)")
        }
        // Endpoints retain authored height, slope, bank; deliberately placed crest sheds slope continuously.
        for (s,h,g,b) in [(0.0,0.0,0.015,-0.015),(96.0,4.8,0.060,0.020),
                           (168,8,0,0.045),(224,6.5,-0.052,-0.012),(344,7,0,0)] {
            let v = try at(s)
            try approx(v.height,h,2e-14,"knot h"); try approx(v.dhds,g,2e-14,"knot grade"); try approx(v.dhdl,b,2e-14,"knot bank")
        }
        try check(try at(160).dhds > 0 && at(176).dhds < 0,"opposite crest grades")
        try check(try at(168,4).height > at(168,-4).height,"signed bank")
        try check(try at(272).run == .engineeredRamp && at(286).run == .engineeredRamp && at(296).run == .street,"ramp domain")
        try check(try at(128,1.75).run == .street,"a pothole is not a jump trigger")
        // C2 height field: derivative field has no discontinuity at intentional span edges or wear boundary.
        for (s,l) in [(96.0,2.7),(168.0,0.0),(224.0,-2.0),(272.0,4.0),(296.0,0.0),(128-0.72,1.75),(172+0.40,-0.8)] {
            let eps = 1e-4, a = try at(s-eps,l), b = try at(s,l), c = try at(s+eps,l)
            try approx(a.dhds,c.dhds,1e-6,"grade continuity")
            try approx((b.dhds-a.dhds)/eps,(c.dhds-b.dhds)/eps,0.002,"curvature continuity")
        }
        for (s,l,d,id) in [(128.0,1.75,-0.034,AfterglowRoadPilot.dockPothole),(172,-0.8,0.007,AfterglowRoadPilot.repavedEdge)] {
            let a = try at(s,l), b = try at(s,l,clean)
            try check(a.wearID == id && a.roadID == AfterglowRoadPilot.roadID,"stable IDs")
            try approx(a.height-b.height,d,1e-14,"signed wear depth")
            try approx(a.dhds,b.dhds,1e-14,"centre grade"); try approx(a.dhdl,b.dhdl,1e-14,"centre bank")
        }
        try check(try at(128,-1.75).wearID == nil,"other lane must stay intact")
        try check(try at(129,1.75).wearID == nil && at(172,-4).wearID == nil,"locality")
        // Sample both independent consumers. Left/right tile owners derive the same global station, not tile seeds.
        let seams: [Double] = [32,96,127.75,128,168,172,224,288,320]
        for s in seams {
            for i in -21...21 {
                let l = Double(i)*0.25
                let mesh = profile.sample(station:(s-32)+32,lateral:l)
                let support = profile.sample(station:s+0,lateral:l)
                try check(mesh == support && mesh != nil,"tile edge mismatch")
            }
        }
        // Dense differential check against numerical derivatives, including off-axis pothole and repair rims.
        let eps = 0.00001
        for (start,stop,stepS) in [(0.7,343.6,0.83),(127.20,128.8,0.012),(171.5,172.5,0.015)] {
            var s = start
            while s <= stop {
                for j in -40...40 {
                    let l = Double(j)*0.125, v = try at(s,l), n = v.chartUnitNormal
                    try approx(v.dhds,(try at(s+eps,l).height-at(s-eps,l).height)/(2*eps),2e-8,"station derivative")
                    try approx(v.dhdl,(try at(s,l+eps).height-at(s,l-eps).height)/(2*eps),2e-8,"cross derivative")
                    try approx(n.x*n.x+n.y*n.y+n.z*n.z,1,1e-14,"unit")
                    try approx(n.z + n.y*v.dhds,0,1e-14,"normal station orthogonality")
                    try approx(n.x + n.y*v.dhdl,0,1e-14,"normal lateral orthogonality")
                    try check(n.y.isFinite && n.y > 0.9 && abs(v.dhds) < 0.401 && abs(v.dhdl) < 0.326,"finite bounds")
                    let metric = 1.0-0.03*l
                    guard let curved = v.roadFrameUnitNormal(stationMetric:metric) else { throw Failure("valid offset curve") }
                    try approx(curved.z*metric + curved.y*v.dhds,0,1e-14,"curve offset metric")
                }
                s += stepS
            }
        }
        // Same physical position, different speed/timestep, direction and consumer ordering => same geometry.
        for speed in [6,12,24,48,72] {
            for hz in [30,60,120] {
                for t in 0...120 {
                    let s = Double(speed*t)/Double(hz)
                    let v = try at(s,1.75)
                    let back = try at((s+512)-512,1.75)
                    try approx(v.height,back.height,1e-13,"no frame or direction memory")
                    if t % hz == 0 { try check(try at(Double(speed*(t/hz)),1.75) == v,"source rate mismatch") }
                }
            }
        }
        for s in [Double.nan,.infinity,-.infinity,-1,344.00001,1e20] { try check(profile.sample(station:s,lateral:0) == nil,"station bounds") }
        for l in [Double.nan,.infinity,-.infinity,5.251,-5.251] { try check(profile.sample(station:0,lateral:l) == nil,"width bounds") }
        for m in [Double.nan,.infinity,-1,0,0.2499,4.001] { try check(try at(1).roadFrameUnitNormal(stationMetric:m) == nil,"bad folded geometry") }
        // Corrupt/superseded authored data must fail admission, including compounded grade at road edge.
        let plain: [R.Knot] = [.init(0,0),.init(40,0)]
        func expect(_ error: R.SurfaceError, id:UInt32=1, width:Double=4, crown:Double=0,
                    knots:[R.Knot]?=nil, defs:[R.Defect]=[]) throws {
            do {
                _ = try R(roadID:id,halfWidth:width,crown:crown,knots:knots ?? plain,defects:defs)
                throw Failure("accepted invalid profile")
            } catch let e as R.SurfaceError { try check(e == error,"unexpected rejection: \(e)") }
        }
        func defect(_ id:UInt32=1,s:Double=20,l:Double=0,rs:Double=0.8,rl:Double=0.6,
                    a:Double = -0.03, style:R.Wear = .pothole) -> R.Defect {
            .init(id:id,style:style,s:s,l:l,radiusS:rs,radiusL:rl,amplitude:a)
        }
        try expect(.invalidProfile,id:0); try expect(.invalidProfile,width:.nan); try expect(.invalidProfile,crown:0.046)
        try expect(.invalidProfile,knots:[]); try expect(.invalidKnot,knots:[.init(0,0),.init(0,0)])
        try expect(.invalidKnot,knots:[.init(0,0),.init(40,.nan)]); try expect(.invalidGrade,knots:[.init(0,0),.init(40,20)])
        try expect(.invalidGrade,knots:[.init(0,0,bank:-0.12),.init(2,0,bank:0.12)])
        for d in [defect(0),defect(s:.nan),defect(l:.infinity),defect(l:4),defect(rs:0),defect(rl:.nan),
                  defect(a:-0.046),defect(a:0.002),defect(a:0.013,style:.repair),defect(rl:0.12,a:-0.04)] {
            try expect(.invalidDefect,defs:[d])
        }
        try expect(.invalidDefect,defs:[defect(),defect(1,s:25)])
        try expect(.overlappingDefects,defs:[defect(),defect(2,s:20.1)])
        let ds = [defect(1,s:8),defect(2,s:12),defect(3,s:10)]
        let r1 = try R(roadID:2,halfWidth:4,crown:0,knots:plain,defects:ds)
        let r2 = try R(roadID:2,halfWidth:4,crown:0,knots:plain,defects:ds.reversed())
        for s in 0...160 { try check(try at(Double(s)/4,0,r1) == at(Double(s)/4,0,r2),"registry order must not alter results") }
        print("PASS \(assertions) road-surface checks")
    }
}
