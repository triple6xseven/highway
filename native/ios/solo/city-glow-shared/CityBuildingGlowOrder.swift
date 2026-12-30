import Foundation

/// Original Three r187 transparent depth is undivided clip Z, not distance.
/// The cached street and optical centers are the full original geometries;
/// building center is authenticated from the immutable point pack once.
enum CityBuildingGlowLayer: String, CaseIterable {
    case street = "street.glow", building = "building.glow", optics = "player.optics"
}
enum CityBuildingGlowOrder {
    static func center(_ pack: CityBuildingGlowPack) throws -> SIMD3<Double> {
        var lo=SIMD3<Double>(repeating:.infinity), hi=SIMD3<Double>(repeating: -.infinity)
        for i in 0..<CityBuildingGlowPack.count {
            let p=try pack.point(at:i), q=SIMD3(Double(p.x),Double(p.y),Double(p.z))
            for j in 0..<3 {lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])}
        }
        let c=(lo+hi)*0.5
        guard c == SIMD3(2.1668701171875,73.0714168548584,-3.95416259765625) else {throw CityBuildingGlowError.source}
        return c
    }
    static func project(clip:[SIMD4<Double>],model:[SIMD4<Double>],building:SIMD3<Double>)throws->[CityBuildingGlowLayer]{
        guard clip.count==4, model.count==4, model[0].w==0,model[1].w==0,model[2].w==0,model[3].w==1,
              building==SIMD3(2.1668701171875,73.0714168548584,-3.95416259765625),
              (clip+model).allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite && abs(q[$0])<=1e8}}) else{throw CityBuildingGlowError.view}
        func p(_ x:SIMD3<Double>)->SIMD4<Double>{.init(x.x,x.y,x.z,1)}
        func mul(_ a:[SIMD4<Double>],_ x:SIMD4<Double>)->SIMD4<Double>{a[0]*x.x+a[1]*x.y+a[2]*x.z+a[3]*x.w}
        let z:[(CityBuildingGlowLayer,Double)]=[
            (.street,mul(clip,p(CityX33StockPlayerSource.glowCenter)).z),
            (.building,mul(clip,p(building)).z),
            (.optics,mul(clip,mul(model,p(CityX33StockPlayerSource.opticalCenter))).z)]
        guard z.allSatisfy({$0.1.isFinite}) else{throw CityBuildingGlowError.view}
        let sorted=z.sorted{$0.1>$1.1}
        for i in 1..<sorted.count{
            let a=sorted[i-1].1,b=sorted[i].1
            guard abs(a-b)>1e-8*max(1,max(abs(a),abs(b))) else{throw CityBuildingGlowError.view}
        }
        return sorted.map(\.0)
    }
    static func validate(_ layers:[CityBuildingGlowLayer],legacy:CityX33TransparentOrder)throws{
        guard layers.count==3,Set(layers).count==3,
              layers.filter({$0 != .building}) == (legacy == .glowThenOptics ? [.street,.optics] : [.optics,.street])
        else{throw CityBuildingGlowError.identity}
    }
}
