import Foundation

/// Original supplementary render rows, authored immutable geometry and
/// source-bound camera/clock. No physics or save writes from this owner.
struct CityAsterionDecorationAssets {
    let landmarks:CityLandmarkDrawData,glow:CityBuildingGlowPack
    let hunt:NativeRelicHunt
}
enum CityAsterionTransparentLayer:String {
    case optics="player.optics",street="street.glow",building="building.glow",air="atmosphere.biomeParticles"
}
struct CityAsterionDecorationFrame {
    let rail:[CityHeliosRailInstance],relic:[NativeRelicInstance]
    let railKey:Double?,glow:CityBuildingGlowSelection
    let order:[CityAsterionTransparentLayer]
    let matrices:[SIMD4<Float>]
}
@MainActor final class CityAsterionDecorationOwner {
    private let assets:CityAsterionDecorationAssets,glow:CityBuildingGlowSelector,center:SIMD3<Double>
    private var railSort:CityLandmarkRailSort
    /// Actual original BufferGeometry bounding sphere center (position
    /// attribute consists of the authored Float32 seeds, not world points).
    private static let airCenter:SIMD3<Double> = {
        let v=CityBiomeAir.seeds
        var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
        for i in stride(from:0,to:v.count,by:3){for j in 0..<3{lo[j]=min(lo[j],Double(v[i+j]));hi[j]=max(hi[j],Double(v[i+j]))}}
        return (lo+hi)*0.5
    }()
    private let intact:[SIMD4<Float>]
    init(_ a:CityAsterionDecorationAssets)throws {
        assets=a;glow=CityBuildingGlowSelector(pack:a.glow);center=try CityBuildingGlowOrder.center(a.glow)
        railSort=try CityLandmarkRailSort(a.landmarks)
        intact=try CityFacadeDynamic.packet(arch:Array(repeating:.identity,count:3),shelters:Array(repeating:Array(repeating:.identity,count:4),count:7))
    }
    func prepare(_ cam:CityAdvancedChaseFrame,s:CitySessionSnapshot,air:CityBiomeAir.Sample?)throws->CityAsterionDecorationFrame {
        let i=cam.terrainInput,v=cam.view
        guard cam.pose.pose.snapshot==s,let traffic=s.trafficHistory else{throw CityHeliosRenderFailureX43.stale}
        // No real shelter/arch damage authority in this physical scope. Fail
        // closed rather than invent a hit, silently reset a shelter or omit
        // visible intact authored geometry.
        guard !s.streetHistory.active.contains(where:{[11308,11309].contains($0.id)}) else{throw CityFacadeDynamicError.history}
        let rail=try CityHeliosSkyRailSelection.sourceRows(assets:assets.landmarks.source,x:i.x,z:i.z,trafficClock:traffic.clock,reach:i.reach,planes:i.planes)
        let relic=try CityLandmarkDrawData.relicRows(x:i.x,z:i.z,time:s.pose.time,planes:i.planes,hunt:assets.hunt)
        let selected=try glow.select(eye:v.eye,reach:i.reach)
        let m=cam.pose.pose.sprung
        let cols=[SIMD4(m.right.x,m.right.y,m.right.z,0),SIMD4(m.up.x,m.up.y,m.up.z,0),SIMD4(m.back.x,m.back.y,m.back.z,0),SIMD4(m.position.x,m.position.y,m.position.z,1)]
        let projected=try CityBuildingGlowOrder.project(clip:v.glClip,model:cols,building:center)
        var order=projected.map{ layer in
            switch layer{case .street:return CityAsterionTransparentLayer.street;case .building:return .building;case .optics:return .optics}
        }
        if air != nil {
            func point(_ p:SIMD3<Double>)->Double{v.glClip[0].z*p.x+v.glClip[1].z*p.y+v.glClip[2].z*p.z+v.glClip[3].z}
            let o=CityX33StockPlayerSource.opticalCenter
            let world=cols[0]*o.x+cols[1]*o.y+cols[2]*o.z+cols[3]
            let depth:[CityAsterionTransparentLayer:Double]=[.optics:point(.init(world.x,world.y,world.z)),.street:point(CityX33StockPlayerSource.glowCenter),.building:point(center),.air:point(Self.airCenter)]
            guard depth.values.allSatisfy(\.isFinite) else{throw CityBuildingGlowError.view}
            order.append(.air);order.sort{depth[$0]!>depth[$1]!}
        }
        let key=try railSort.key(rows:rail,clip:v.glClip)
        return .init(rail:rail,relic:relic,railKey:key,glow:selected,order:order,matrices:intact)
    }
}
