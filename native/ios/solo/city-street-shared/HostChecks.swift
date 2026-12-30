import Foundation
private enum Failure:Error {case unexpected}
private func require(_ b:Bool)throws{if !b{throw Failure.unexpected}}
private struct Source:Decodable {
    struct Camera:Decodable{let eye,view,glProjection,glClip:[Double],planes:[[Double]]}
    struct Body:Decodable{let x,z,altitude:Double}
    let camera:Camera,state:Body,time:Double,material:[[Float]]
}
@main @MainActor enum HostChecks {
    static func main()throws {
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),street=URL(fileURLWithPath:a[2])
        let data=try CityPracticeAdvancedResourcesV1.load(root:root.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let archive=try CityTileArchive(data:data.terrainWest,scope:.qualifiedWest)
        let catalogue=try CityStreetVisualCatalogue(archive:archive)
        let dir=root.appendingPathComponent("CityComposedVisualAssetsV1/StreetMeshes")
        let mesh=try CityStreetMeshPack.load(manifestURL:dir.appendingPathComponent("street-mesh-catalog.v1.json"),geometryURL:dir.appendingPathComponent("StreetMeshes.native.bin"),materialURL:dir.appendingPathComponent("StreetMaterial.source.bin"),catalogue:catalogue)
        let selector=try CityX44StreetSelector(pack:CityX44StreetPlacements.load(root:street),mesh:mesh)
        let rows=try JSONDecoder().decode([Source].self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try require(rows.count==12)
        func cols(_ a:[Double])->[SIMD4<Double>] {
            var out=[SIMD4<Double>]()
            for i in stride(from:0,to:a.count,by:4){out.append(SIMD4(a[i],a[i+1],a[i+2],a[i+3]))}
            return out
        }
        var opaque=0,points=0,refusals=0,normalizationDifferences=0
        for row in rows {
            let c=row.camera,b=row.state
            let u=try CityStreetDrawUniforms(glClipColumns:cols(c.glClip),glViewColumns:cols(c.view),glProjectionColumns:cols(c.glProjection),material:CityStockTerrainUniforms.clearHeliosChase(row.material),width:896,height:414,eye:.init(x:c.eye[0],y:c.eye[1],z:c.eye[2]),sourceReach:305.76)
            if c.planes != u.planes {normalizationDifferences+=1}
            let p=try selector.select(.init(eye:SIMD3(c.eye[0],c.eye[1],c.eye[2]),planes:c.planes,body:SIMD3(b.x,b.altitude,b.z),trafficClock:row.time,reach:305.76))
            let packet=try CityStreetSharedPacket(plan:p,uniforms:u,mesh:mesh)
            try require(packet.plan.glowWords==p.glowWords && packet.opaqueDraws==p.batches.reduce(0){$0+$1.draws})
            opaque+=packet.opaqueDraws;points+=p.glowIDs.count
            let invalid:[X44StreetPlan]=[
                .init(batches:p.batches+p.batches,glowIDs:p.glowIDs,glowWords:p.glowWords),
                .init(batches:p.batches,glowIDs:p.glowIDs,glowWords:p.glowWords+Array(repeating:.zero,count:2)),
                .init(batches:p.batches,glowIDs:[4,4],glowWords:Array(repeating:.zero,count:4)),
                .init(batches:p.batches,glowIDs:[4],glowWords:[SIMD4(.nan,0,0,0),.zero])
            ]
            for bad in invalid {
                do{_=try CityStreetSharedPacket(plan:bad,uniforms:u,mesh:mesh);throw Failure.unexpected}catch is X44StreetError{refusals+=1}
            }
        }
        var cases=0
        for (limit,maxCount,bytes) in [(42,130,96),(128,2497,32)]{
            for n in 0...maxCount {
                var next=0,chunks=0
                for i in stride(from:0,to:n,by:limit){
                    let r=CityStreetSharedPacket.chunk(i,count:n,limit:limit)
                    try require(r.lowerBound==next && r.count>0 && r.count*bytes<=4096)
                    next=r.upperBound;chunks+=1
                }
                try require(next==n && chunks==(n+limit-1)/limit);cases+=1
            }
        }
        try require(opaque>0 && points>0 && normalizationDifferences>0 && refusals==48)
        print("ASHLEY_CITY_STREET_SHARED_HOST_PASS sourceViews=12 opaqueDraws=\(opaque) pointRows=\(points) chunkCases=\(cases) refused=\(refusals) normalizationDifferences=\(normalizationDifferences) GPU=false")
    }
}
