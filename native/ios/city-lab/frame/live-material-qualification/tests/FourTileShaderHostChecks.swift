import Foundation
@main enum FourTileShaderHostChecks {
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==2,"exact canonical source material shader fixture")
        _=try FourTileShaderFixture.load(URL(fileURLWithPath:a[1])).validateHost()
    }
}
