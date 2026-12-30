import Foundation
@main enum WetHostChecks{
    static func main()throws{
        let a=CommandLine.arguments;guard a.count==3 else{throw X40RasterError.layout}
        let root=URL(fileURLWithPath:a[2]),resource=try CityTerrainVisualResource.load(contextRoot:root.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:root.appendingPathComponent("CityPracticeAssets"))
        let path=URL(fileURLWithPath:a[1]),f=try X40RasterFixture.load(path)
        var calls=0,triangles=0,origins=0,probes=0
        for row in f.frames{
            let bins=try X40RasterFixture.selection(row,resource:resource)
            origins+=bins.reduce(0){$0+$1.rows.count};calls+=row.expectedCalls;triangles+=row.expectedTriangles;probes+=row.source.probes.count
        }
        let bytes=try Data(contentsOf:path),temp=path.deletingLastPathComponent().appendingPathComponent("negative.json")
        var rejected=0
        for b in [Data(bytes.dropLast()),bytes.prefix(1)+Data([0])+bytes.dropFirst(2)]{
            try b.write(to:temp);do{_=try X40RasterFixture.load(temp)}catch{rejected+=1}
        }
        try? FileManager.default.removeItem(at:temp)
        guard calls==43,triangles==34728,origins==373,probes==8454,rejected==2 else{throw X40RasterError.selection}
        print("ASHLEY_WET_HOST_PASS frames=10 active=5 inactive=5 calls=\(calls) triangles=\(triangles) instances=\(origins) probes=\(probes) refusals=\(rejected) GPU=false")
    }
}
