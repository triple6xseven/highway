// Plan-space source data and a once-built route index. Metres; +z is north on the plan.
import Foundation

struct HAPlanPoint: Equatable {
    let x, z: Double
    init(_ x: Double, _ z: Double) { self.x = x; self.z = z }
    static func + (a: Self, b: Self) -> Self { .init(a.x+b.x,a.z+b.z) }
    static func - (a: Self, b: Self) -> Self { .init(a.x-b.x,a.z-b.z) }
    static func * (a: Self, b: Double) -> Self { .init(a.x*b,a.z*b) }
    var length: Double { hypot(x,z) }
    var finite: Bool { x.isFinite && z.isFinite }
    var unit: Self { self * (1 / length) }
    func cross(_ b: Self) -> Double { x*b.z-z*b.x }
    func dot(_ b: Self) -> Double { x*b.x+z*b.z }
}
struct HAPlanNode { let id: String; let point: HAPlanPoint }
enum HAStreetKind { case boulevard, promenade, marketLane, climb }
struct HAPlanRoad {
    let id, from, to: String
    let c1, c2: HAPlanPoint // Cubic control points; endpoints are shared junctions.
    let width: Double // Full drivable width, not including pavement.
    let kind: HAStreetKind
    let oneWay: Bool
}
struct HAStreetFrontage {
    let id, road, landmark: String
    let station: Double // Fraction of forward centreline distance, NOT Bézier parameter.
    let side: Int       // +1 = left of forward circulation, -1 = right.
    let setback, length, depth: Double // setback measured from the road edge to the near face
}
struct HAWorldDistrict {
    let id: String
    var nodes: [HAPlanNode], roads: [HAPlanRoad], frontages: [HAStreetFrontage]
}
struct HAStreetArc: Equatable { let road: String; let reverse: Bool }
struct HAStreetPose { let point, forward: HAPlanPoint }

/// Trim each participating road by this distance, then sample the connector between them.
/// A geometry/authoring proposal, not automatic steering or a new driveable surface.
struct HAStreetTurn {
    let trimMeters: Double
    fileprivate let curve: HACubicRoad
    func pose(at t: Double) -> HAStreetPose? {
        guard t.isFinite && (0...1).contains(t) else {return nil}
        let tangent=curve.tangent(t)
        guard tangent.length>1e-8 else {return nil}
        return .init(point:curve.at(t),forward:tangent.unit)
    }
}
struct HABuiltFrontage {
    let id, landmark: String
    let center, forward: HAPlanPoint
    let length, depth: Double
}
enum HACityTopologyError: Error, Equatable {
    case invalidID, duplicateID, missingJunction, invalidGeometry, illegalCrossing, ambiguousExit
    case deadEnd, disconnected, invalidFrontage
}

fileprivate struct HACubicRoad {
    let a,b,c,d: HAPlanPoint
    func at(_ t: Double) -> HAPlanPoint {
        let v = 1-t
        return a*(v*v*v) + b*(3*v*v*t) + c*(3*v*t*t) + d*(t*t*t)
    }
    func tangent(_ t: Double) -> HAPlanPoint {
        let v = 1-t
        return (b-a)*(3*v*v) + (c-b)*(6*v*t) + (d-c)*(3*t*t)
    }
}

// Deterministic, bounded chord table built at load time (never per frame).
private struct HAIndexedRoad {
    let source: HAPlanRoad, curve: HACubicRoad
    var lengths: [Double] = [0], points: [HAPlanPoint] = []
    static let steps = 64
    init(_ s: HAPlanRoad, _ a: HAPlanPoint, _ d: HAPlanPoint) throws {
        self.source = s
        curve = .init(a:a,b:s.c1,c:s.c2,d:d)
        guard a.finite && d.finite && s.c1.finite && s.c2.finite &&
            s.width.isFinite && (2...40).contains(s.width) && s.from != s.to else {
            throw HACityTopologyError.invalidGeometry
        }
        points.reserveCapacity(Self.steps + 1); lengths.reserveCapacity(Self.steps + 1)
        points.append(a)
        for i in 0...Self.steps {
            let t = Double(i)/Double(Self.steps)
            let v = curve.tangent(t).length
            guard v.isFinite && v > 0.1 else { throw HACityTopologyError.invalidGeometry }
            guard i > 0 else { continue }
            let p = curve.at(t), h = (p-points[i-1]).length
            guard h.isFinite && h > 0.0001 else { throw HACityTopologyError.invalidGeometry }
            lengths.append(lengths[i-1]+h); points.append(p)
        }
    }
    var length: Double { lengths[Self.steps] }
    func pose(meters: Double, reverse: Bool) -> HAStreetPose {
        let s = reverse ? length - meters : meters
        var lo=0, hi=Self.steps
        while hi-lo>1 { let mid=(lo+hi)/2; if lengths[mid] <= s {lo=mid} else {hi=mid} }
        let t=(Double(lo)+(s-lengths[lo])/(lengths[hi]-lengths[lo]))/Double(Self.steps)
        return .init(point:curve.at(t), forward:curve.tangent(t).unit * (reverse ? -1:1))
    }
}
private func haPlanTouch(_ a: HAPlanPoint, _ b: HAPlanPoint, _ c: HAPlanPoint, _ d: HAPlanPoint) -> Bool {
    let e = 1e-8
    guard max(a.x,b.x)+e >= min(c.x,d.x) && max(c.x,d.x)+e >= min(a.x,b.x)
        && max(a.z,b.z)+e >= min(c.z,d.z) && max(c.z,d.z)+e >= min(a.z,b.z) else { return false }
    let ab=b-a, cd=d-c
    func sign(_ x: Double) -> Int { x > e ? 1 : (x < -e ? -1 : 0) }
    return sign(ab.cross(c-a))*sign(ab.cross(d-a))<=0 && sign(cd.cross(a-c))*sign(cd.cross(b-c))<=0
}

struct HAWorldTopology {
    let districtID: String
    private var roads: [String: HAIndexedRoad] = [:]
    private var exits: [String: [HAStreetArc]] = [:]
    private(set) var frontages: [HABuiltFrontage] = []
    init(_ spec: HAWorldDistrict) throws {
        districtID=spec.id
        var ids = Set<String>()
        func checkID(_ id: String) throws {
            guard !id.isEmpty && id.utf8.count<=96 && id.utf8.allSatisfy({ (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 46 }) else { throw HACityTopologyError.invalidID }
            guard ids.insert(id).inserted else { throw HACityTopologyError.duplicateID }
        }
        try checkID(spec.id)
        var nodes: [String:HAPlanPoint]=[:]
        for n in spec.nodes {
            try checkID(n.id)
            guard n.point.finite else { throw HACityTopologyError.invalidGeometry }
            nodes[n.id]=n.point
        }
        var entries: [String:[String]]=[:], approaches: [String:[HAPlanPoint]]=[:]
        for s in spec.roads {
            try checkID(s.id)
            guard let a=nodes[s.from], let b=nodes[s.to] else { throw HACityTopologyError.missingJunction }
            let r=try HAIndexedRoad(s,a,b)
            roads[s.id]=r
            exits[s.from,default:[]].append(.init(road:s.id,reverse:false)); entries[s.to,default:[]].append(s.from)
            if !s.oneWay { exits[s.to,default:[]].append(.init(road:s.id,reverse:true)); entries[s.from,default:[]].append(s.to) }
            approaches[s.from,default:[]].append(r.curve.tangent(0).unit)
            approaches[s.to,default:[]].append(r.curve.tangent(1).unit * -1)
        }
        guard let start=spec.nodes.first?.id else {throw HACityTopologyError.disconnected}
        for n in spec.nodes {
            let v=approaches[n.id] ?? []
            guard v.count >= 2 else {throw HACityTopologyError.deadEnd}
            for i in v.indices {
                for j in v.indices where j>i {
                    if v[i].dot(v[j]) > 0.984807753 { throw HACityTopologyError.ambiguousExit } // ~10°
                }
            }
        }
        // A physically connected map can still strand a player behind one-way roads.
        func reachesAll(_ reverse: Bool) -> Bool {
            var pending=[start], seen=Set([start])
            while let n=pending.popLast() {
                let targets: [String]
                if reverse { targets=entries[n] ?? [] }
                else { targets=(exits[n] ?? []).compactMap { arc in roads[arc.road].map { arc.reverse ? $0.source.from : $0.source.to } } }
                for v in targets where seen.insert(v).inserted {pending.append(v)}
            }
            return seen.count==nodes.count
        }
        let outConnected=reachesAll(false), inConnected=reachesAll(true)
        guard outConnected && inConnected else { throw HACityTopologyError.disconnected }

        // Every arrival must have a legal onward option other than reversing that same corridor.
        for r in spec.roads {
            guard (exits[r.to] ?? []).contains(where: {$0.road != r.id}),
                r.oneWay || (exits[r.from] ?? []).contains(where: {$0.road != r.id}) else {
                throw HACityTopologyError.deadEnd
            }
        }

        // At-grade layout only. Crossing away from a shared junction must be authored explicitly.
        let all=spec.roads.compactMap {roads[$0.id]}
        for i in all.indices {
            let p=all[i]
            for j in i..<all.count {
                let q=all[j]
                for k in 0..<HAIndexedRoad.steps {
                    for l in 0..<HAIndexedRoad.steps {
                        if i==j && l<=k+1 {continue}
                        let last=HAIndexedRoad.steps-1
                        if i != j && ((k==0 && l==0 && p.source.from==q.source.from)
                            || (k==0 && l==last && p.source.from==q.source.to)
                            || (k==last && l==0 && p.source.to==q.source.from)
                            || (k==last && l==last && p.source.to==q.source.to)) {continue}
                        if haPlanTouch(p.points[k],p.points[k+1],q.points[l],q.points[l+1]) {throw HACityTopologyError.illegalCrossing}
                    }
                }
            }
        }
        for f in spec.frontages {
            try checkID(f.id); try checkID(f.landmark)
            guard let r=roads[f.road], (0.05...0.95).contains(f.station), absSafeSide(f.side),
                (0.5...100).contains(f.setback), (2...150).contains(f.length), (2...100).contains(f.depth) else {
                throw HACityTopologyError.invalidFrontage
            }
            let p=r.pose(meters:r.length*f.station,reverse:false)
            let left=HAPlanPoint(-p.forward.z,p.forward.x)
            let center=p.point+left*(Double(f.side)*(r.source.width/2+f.setback+f.depth/2))
            let frontage=HABuiltFrontage(id:f.id,landmark:f.landmark,center:center,forward:p.forward,length:f.length,depth:f.depth)
            // Exclude the full carriageway, not just its centre. Transform each plan segment to
            // parcel coordinates, then clip against the parcel conservatively expanded by road radius.
            for other in all {
                let ex=f.length/2+other.source.width/2, ez=f.depth/2+other.source.width/2
                for i in 0..<HAIndexedRoad.steps {
                    let av=other.points[i]-center, bv=other.points[i+1]-center
                    let a=HAPlanPoint(av.dot(p.forward),av.dot(left)), b=HAPlanPoint(bv.dot(p.forward),bv.dot(left))
                    if haPlanClipRect(a,b,ex,ez) {throw HACityTopologyError.invalidFrontage}
                }
            }
            guard !frontages.contains(where: {haParcelsOverlap($0,frontage)}) else {
                throw HACityTopologyError.invalidFrontage
            }
            frontages.append(frontage)
        }
    }
    func outgoing(from junction: String) -> [HAStreetArc] { exits[junction] ?? [] }
    func length(of road: String) -> Double? { roads[road]?.length }
    func pose(on arc: HAStreetArc, meters: Double) -> HAStreetPose? {
        guard let road=roads[arc.road], !(arc.reverse && road.source.oneWay),
              meters.isFinite && (0...road.length).contains(meters) else {return nil}
        return road.pose(meters:meters,reverse:arc.reverse)
    }
    func turn(from incoming: HAStreetArc, to outgoing: HAStreetArc) -> HAStreetTurn? {
        guard incoming.road != outgoing.road, let a=roads[incoming.road], let b=roads[outgoing.road],
              !(incoming.reverse && a.source.oneWay), !(outgoing.reverse && b.source.oneWay),
              (incoming.reverse ? a.source.from : a.source.to)==(outgoing.reverse ? b.source.to : b.source.from)
              else {return nil}
        let trim=min(min(a.length,b.length)*0.20, min(a.source.width,b.source.width)*0.65)
        let entry=a.pose(meters:a.length-trim,reverse:incoming.reverse)
        let exit=b.pose(meters:trim,reverse:outgoing.reverse)
        let handle=trim*0.60
        return .init(trimMeters:trim,curve:.init(a:entry.point,b:entry.point+entry.forward*handle,
                    c:exit.point-exit.forward*handle,d:exit.point))
    }
    func routeLength(from start: String, arcs: [HAStreetArc], to end: String) -> Double? {
        var node=start, distance=0.0
        guard !arcs.isEmpty else {return nil}
        for arc in arcs {
            guard let r=roads[arc.road], !(arc.reverse && r.source.oneWay),
                  (arc.reverse ? r.source.to : r.source.from)==node else {return nil}
            distance+=r.length; node=arc.reverse ? r.source.from : r.source.to
        }
        return node==end ? distance : nil
    }
}
private func absSafeSide(_ side: Int) -> Bool { side == -1 || side == 1 }
private func haPlanClipRect(_ a: HAPlanPoint, _ b: HAPlanPoint, _ ex: Double, _ ez: Double) -> Bool {
    var lo=0.0, hi=1.0
    func clip(_ p: Double, _ d: Double, _ r: Double) -> Bool {
        if abs(d)<1e-10 {return abs(p)<=r}
        let t0=(-r-p)/d, t1=(r-p)/d
        lo=max(lo,min(t0,t1)); hi=min(hi,max(t0,t1)); return lo<=hi
    }
    return clip(a.x,b.x-a.x,ex) && clip(a.z,b.z-a.z,ez)
}


// Separating-axis test on the two authored parcel footprints (not their world AABBs).
private func haParcelsOverlap(_ a: HABuiltFrontage,_ b: HABuiltFrontage) -> Bool {
    let al=HAPlanPoint(-a.forward.z,a.forward.x), bl=HAPlanPoint(-b.forward.z,b.forward.x)
    func separated(_ axis: HAPlanPoint) -> Bool {
        let ra=0.5*(a.length*abs(a.forward.dot(axis))+a.depth*abs(al.dot(axis)))
        let rb=0.5*(b.length*abs(b.forward.dot(axis))+b.depth*abs(bl.dot(axis)))
        return abs((b.center-a.center).dot(axis))>ra+rb
    }
    return !(separated(a.forward) || separated(al) || separated(b.forward) || separated(bl))
}
