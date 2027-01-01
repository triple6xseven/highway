# Witness-only access to the exact original upward triangle index. No source
# floor selection mutation and no new active world owner.
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1])/'TidalWorldSurface.swift';b=p.read_bytes();assert hashlib.sha256(b).hexdigest()=='39516c9175351a8d6208d710bce96b1620a82febb9ae00de897fda2fee9d1807';s=b.decode();o=Path(sys.argv[2]);o.write_text(s+'''

extension TidalWorldSurface {
    struct SupportPlane:Equatable {
        let id:Int,section:String,kind:Kind,a,b,c,normal:SIMD3<Double>
        func y(x:Double,z:Double)->Double{a.y-(normal.x*(x-a.x)+normal.z*(z-a.z))/normal.y}
        var vertices:[SIMD3<Double>]{[a,b,c]}
    }
    private func plane(_ id:Int)->SupportPlane {let f=faces[id];return .init(id:id,section:f.id,kind:f.kind,a:f.a,b:f.b,c:f.c,normal:f.normal)}
    /// Original strictly selected floor triangle, only when original contact
    /// actually selects a non-road source face. No fake plane for analytic road.
    func sourceSupportPlane(x:Double,z:Double)->SupportPlane? {
        guard let actual=contact(x:x,z:z),actual.kind != .road,let bucket=floor[Self.cell(x,z)]else{return nil}
        var winner:Int?,height = -Double.infinity
        for id in bucket{let f=faces[id],a=((f.b.z-f.c.z)*(x-f.c.x)+(f.c.x-f.b.x)*(z-f.c.z))*f.inv,b=((f.c.z-f.a.z)*(x-f.c.x)+(f.a.x-f.c.x)*(z-f.c.z))*f.inv,c=1-a-b
            guard a >= -1e-7,b >= -1e-7,c >= -1e-7 else{continue}
            let y=a*f.a.y+b*f.b.y+c*f.c.y
            if y>height{winner=id;height=y}
        }
        guard let id=winner,height.bitPattern==actual.height.bitPattern,faces[id].id==actual.sectionID,faces[id].normal==actual.normal else{return nil}
        return plane(id)
    }
    private func distance2(_ p:SIMD2<Double>,_ a:SIMD2<Double>,_ b:SIMD2<Double>)->Double{
        let v=b-a,u=p-a,q=v.x*v.x+v.y*v.y,t=q==0 ? 0:max(0,min(1,(u.x*v.x+u.y*v.y)/q)),d=u-v*t
        return d.x*d.x+d.y*d.y
    }
    /// Exact triangles whose XZ projection intersects the conservative
    /// disk, from the same immutable source spatial index. Include a tiny
    /// allowance for original barycentric membership tolerance.
    func supportCandidates(x:Double,z:Double,radius:Double)->[SupportPlane] {
        guard x.isFinite,z.isFinite,radius.isFinite,(0...10).contains(radius)else{return []}
        let q=Self.cell(x-radius-1e-5,z-radius-1e-5),w=Self.cell(x+radius+1e-5,z+radius+1e-5),p=SIMD2(x,z)
        var ids=Set<Int>();for j in q.z...w.z{for i in q.x...w.x{ids.formUnion(floor[.init(x:i,z:j)] ?? [])}}
        return ids.sorted().compactMap{id in let v=faces[id],a=SIMD2(v.a.x,v.a.z),b=SIMD2(v.b.x,v.b.z),c=SIMD2(v.c.x,v.c.z)
            let i=((v.b.z-v.c.z)*(x-v.c.x)+(v.c.x-v.b.x)*(z-v.c.z))*v.inv,j=((v.c.z-v.a.z)*(x-v.c.x)+(v.a.x-v.c.x)*(z-v.c.z))*v.inv,k=1-i-j
            if i>=(-1e-7) && j>=(-1e-7) && k>=(-1e-7){return plane(id)}
            let r=radius+1e-7*(hypot((b-a).x,(b-a).y)+hypot((c-b).x,(c-b).y)+hypot((a-c).x,(a-c).y))+1e-6,d=min(distance2(p,a,b),distance2(p,b,c),distance2(p,c,a))
            return d<=r*r ? plane(id):nil
        }
    }
    /// Sufficient, not necessary, proof that none of the original road
    /// broad-phase segments could override ANY point in the disk. If a road
    /// remains possible, explicitly retain the unresolved analytic surface.
    func roadCouldOverride(x:Double,z:Double,radius:Double)->Bool {
        let q=Self.cell(x-radius,z-radius),w=Self.cell(x+radius,z+radius),p=HAPlanPoint(x,z);var ids=Set<Int>()
        for j in q.z...w.z{for i in q.x...w.x{ids.formUnion(roads[.init(x:i,z:j)] ?? [])}}
        for id in ids {let s=segments[id],(_,d)=projection(p,s),r=s.road.halfWidth+0.25+radius;if d<=r*r{return true}}
        return false
    }
    /// Sufficient exact source-plane neighborhood certificate: entire XZ
    /// disk lies in this triangle; no road candidate or higher competing
    /// triangle plane can override it. Coplanar adjacent source triangles
    /// may share identical plane support. This does not claim whole tyre
    /// footprint if the caller only supplies the tiny support-point disk.
    func stablePlaneDisk(_ f:SupportPlane,x:Double,z:Double,radius:Double)->Bool {
        guard radius>=0,let actual=sourceSupportPlane(x:x,z:z),abs(actual.y(x:x,z:z)-f.y(x:x,z:z))<1e-8,actual.normal==f.normal,actual.id==f.id else{return false}
        if roadCouldOverride(x:x,z:z,radius:radius){return false}
        let v=f.vertices,p=SIMD2(x,z)
        // t.normal.y positive; use absolute signed distance from the local
        // point to all edges, guarded original point membership above.
        for i in 0..<3{let a=SIMD2(v[i].x,v[i].z),b=SIMD2(v[(i+1)%3].x,v[(i+1)%3].z),d=b-a,e=p-a
            let m=hypot(d.x,d.y),distance=abs(d.x*e.y-d.y*e.x)/m
            if distance<=radius+1e-8{return false}}
        let y=f.y(x:x,z:z),gx = -f.normal.x/f.normal.y,gz = -f.normal.z/f.normal.y
        for t in supportCandidates(x:x,z:z,radius:radius)where t.id != f.id{
            let dx = -t.normal.x/t.normal.y-gx,dz = -t.normal.z/t.normal.y-gz
            if t.y(x:x,z:z)-y+hypot(dx,dz)*radius>1e-8{return false}
        }
        return true
    }
}
''')
