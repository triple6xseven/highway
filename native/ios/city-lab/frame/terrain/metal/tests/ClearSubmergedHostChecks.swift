import Foundation
@main enum ClearSubmergedHostChecks {
    static func main()throws {
        let a=CommandLine.arguments
        try StockTerrainFixture.require(a.count==2,"canonical clear original source tape")
        _=try ClearSubmergedFixture.load(URL(fileURLWithPath:a[1])).validateHost()
    }
}
