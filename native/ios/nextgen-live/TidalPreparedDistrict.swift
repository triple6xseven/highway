import Foundation

/// Single actual immutable compiled district. Construct on a worker; the
/// main-actor session and GPU owner both consume this same instance.
struct TidalPreparedDistrict {
    let mesh:TidalDistrictMesh,field:TidalWorldSurface,obstacles:TidalObstacleField,topology:HAWorldTopology
    init()throws {
        let m=try TidalDistrictCompiler.compile()
        mesh=m;field=try TidalWorldSurface(mesh:m);obstacles=try TidalObstacleField(mesh:m)
        topology=try HAWorldTopology(HATidalSwitchyard.district())
    }
}

extension TidalPreparedDistrict {
    /// Read-only clearance of the chase camera against the same physical
    /// district. Reuse an owner-supplied hit array and bound work per frame.
    func cameraClearFraction(from:SIMD3<Double>,to:SIMD3<Double>,hits:inout [TidalObstacleField.Hit])->Double {
        let d=to-from
        let distance=sqrt(d.x*d.x+d.y*d.y+d.z*d.z)
        guard distance.isFinite,distance>0,distance<=32 else{return 0}
        let n=max(1,min(48,Int(ceil(distance/0.25))))
        func clear(_ t:Double)->Bool {
            let p=from+d*t
            if let floor=field.contact(x:p.x,z:p.z),p.y-floor.height<0.15{return false}
            obstacles.overlaps(.init(center:p-SIMD3(0,0.12,0),right:.init(1,0),forward:.init(0,1),halfWidth:0.16,halfLength:0.16,height:0.24),into:&hits)
            return hits.isEmpty
        }
        for i in 1...n {
            let t=Double(i)/Double(n)
            if !clear(t) {
                var low=Double(i-1)/Double(n),high=t
                for _ in 0..<4 {let mid=(low+high)*0.5;if clear(mid){low=mid}else{high=mid}}
                return low
            }
        }
        return 1
    }
}
