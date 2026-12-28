import Foundation
@main enum StockTerrainHostChecks {
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==4,"terrain fixtures / texture package / source oracle")
        let pack=try StockTerrainFixture.loadPack(URL(fileURLWithPath:a[1])),path=URL(fileURLWithPath:a[2]),textures=try StockTerrainFixture.loadTextures(pack,path)
        let f=try JSONDecoder().decode(StockTerrainFixture.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try f.validate(pack,textures)
        let u=try CityStockTerrainUniforms(f.frames[0].uniform)
        let full=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[189,170,188,171],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)
        let wrap=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,171,188,189],nearX:2160,nearZ:2287,clip:StockTerrainFixture.projection,uniform:u)
        let subset=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,188],nearX:-0.01,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)
        try StockTerrainFixture.require(full.entries.count==16 && full.indexCount==28824 && full.drawConstantBytes==1280 && full.patchIDs==wrap.patchIDs && subset.entries.count==8,"stable source draw IDs/shared index counts")
        for (x,y) in zip(full.entries,wrap.entries){try StockTerrainFixture.require(x.constants.count==5 && y.constants[4].x-x.constants[4].x==2160 && y.constants[4].y-x.constants[4].y==2160,"nearest periodic render image")}
        func refuse(_ label:String,_ body:()throws->Void)throws {do{try body()}catch{return};throw StockTerrainFixture.Failure("unexpected admission: "+label)}
        try refuse("duplicate owner"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[189,189],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        try refuse("unqualified owner"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[999],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        try refuse("near pose outside window"){_=try CityStockTerrainDrawPlan(pack:pack,ownerTiles:[170,188],nearX:0,nearZ:127,clip:StockTerrainFixture.projection,uniform:u)}
        for (i,j,value) in [(12,3,Float(0.1)),(13,3,1),(11,0,0.4),(0,0,Float.nan)] {
            var bad=f.frames[0].uniform;bad[i][j]=value
            try refuse("unsupported mode or malformed state"){_=try CityStockTerrainUniforms(bad)}
        }
        let bad=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try FileManager.default.createDirectory(at:bad,withIntermediateDirectories:false);defer{try? FileManager.default.removeItem(at:bad)}
        for t in textures.fields {var bytes=t.bytes;if t.descriptor.id=="rough"{bytes[0]^=1};try bytes.write(to:bad.appendingPathComponent(t.descriptor.id+".bin"))}
        try refuse("modified procedural texture bytes despite equal size"){_=try StockTerrainFixture.loadTextures(pack,bad)}
        print("CITY_STOCK_TERRAIN_HOST_PASS patchIDs=\(full.patchIDs) indices=\(full.indexCount) sharedTextureBytes=\(CityStockTerrainTextures.payloadBytes) negative=8; no GPU or full fragment pixel parity claim")
    }
}
