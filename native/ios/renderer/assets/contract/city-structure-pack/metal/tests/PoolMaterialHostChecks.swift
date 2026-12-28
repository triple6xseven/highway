import Foundation
@main struct PoolMaterialHostChecks {
    static func main()throws {
        let f=try PoolMaterialFixture.Fixture(CommandLine.arguments);try f.source.validateHost(f.pack,f.rough)
        let frame=f.source.frames[0],uniform=try HeliosPoolMaterialUniforms(frame.uniform)
        let absent=try HeliosPoolDrawPlan(pack:f.pack,ownerTiles:[171,188],playerX:frame.player[0],playerZ:frame.player[1],clip:frame.matrix,uniform:uniform)
        try PoolMaterialFixture.require(absent==nil,"west pool cannot render in absent owner tile")
        func refuse(_ label:String,_ body:()throws->Void)throws {do{try body()}catch{return};throw PoolMaterialFixture.Failure("unexpected admission: "+label)}
        try refuse("duplicate owner"){_=try HeliosPoolDrawPlan(pack:f.pack,ownerTiles:[170,170],playerX:-52,playerZ:76,clip:frame.matrix,uniform:uniform)}
        try refuse("invalid owner"){_=try HeliosPoolDrawPlan(pack:f.pack,ownerTiles:[170,999],playerX:-52,playerZ:76,clip:frame.matrix,uniform:uniform)}
        try refuse("invalid placement"){_=try HeliosPoolDrawPlan(pack:f.pack,ownerTiles:[170],playerX:.nan,playerZ:76,clip:frame.matrix,uniform:uniform)}
        for (i,j,value) in [(4,2,Float(0.1)),(4,3,0.1),(5,2,1.1),(0,0,Float.nan)] {var bad=frame.uniform;bad[i][j]=value;try refuse("unqualified source uniform"){_=try HeliosPoolMaterialUniforms(bad)}}
        var tampered=f.rough.bytes;tampered[0]^=1
        try refuse("same-size changed original rough"){_=try PoolMaterialFixture.verifyRough(tampered)}
        var mode=frame.probes[0].values;mode[0][3]=3
        try refuse("unsupported facade mode"){_=try HeliosPoolMaterialProbe.evaluate(mode,uniform:uniform,rough:f.rough)}
        let wet=f.source.frames[1],later=f.source.frames[2]
        try PoolMaterialFixture.require(frame.samples.map(\.rgba)==wet.samples.map(\.rgba),"stock four source modes have no artificial storm.y wet shading")
        try PoolMaterialFixture.require(zip(frame.samples,later.samples).contains{pair in pair.0.kind==7 && pair.0.rgba != pair.1.rgba},"original water clock-dependent shimmer")
        print("HELIOS_POOL_MATERIAL_HOST_PASS originalOpaqueModes=0,2,4,7 authenticGeometryBytes=8352 exactIndices=864 independentCollision=pool0+5posts negatives=9 actualMetalRequired")
    }
}
