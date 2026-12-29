import Foundation
@main enum HostRasterChecks {
    static func main()throws{
        let a=CommandLine.arguments;guard a.count==3 else{throw X40RasterError.layout}
        let asset=URL(fileURLWithPath:a[2]),resource=try CityTerrainVisualResource.load(contextRoot:asset.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:asset.appendingPathComponent("CityPracticeAssets"))
        let fixture=try X40RasterFixture.load(URL(fileURLWithPath:a[1]))
        var calls=0,triangles=0,origins=0
        for f in fixture.frames{
            let bins=try X40RasterFixture.selection(f,resource:resource);origins+=bins.reduce(0,{$0+$1.rows.count})
            calls+=f.expectedCalls;triangles+=f.expectedTriangles
        }
        guard calls==205,triangles==383376,fixture.frames.reduce(0,{$0+$1.source.probes.count})==34599 else{throw X40RasterError.selection}
        print("X40_HOST_ORIGINAL_SELECTION frames=\(fixture.frames.count) calls=\(calls) triangles=\(triangles) instances=\(origins)")
    }
}
