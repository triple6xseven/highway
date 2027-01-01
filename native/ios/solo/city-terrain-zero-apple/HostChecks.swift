import Foundation
@main enum HostChecks {
    static func main()throws {
        let data=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
        precondition(data.count==168)
        precondition(CityTerrainZeroCertificate.supportsManifest(CityTerrainZeroCertificate.sourceManifestSHA))
        precondition(!CityTerrainZeroCertificate.supportsManifest(String(repeating:"0",count:64)))
        var accepted=0,all=0,oneGood:SIMD2<Float>?,oneBad:SIMD2<Float>?
        for tile in 0..<1296 {
            let yes=(data[tile/8] & UInt8(1 << (tile%8))) != 0
            let x=(tile%36)*60-1050,z=(tile/36)*60-1050
            for i in -3...3 {for j in -3...3 {
                let p=SIMD2<Float>(Float(x+i*2160),Float(z+j*2160))
                let inside=abs(p.x)<=4320&&abs(p.y)<=4320
                precondition(CityTerrainZeroCertificate.supports(origin:p)==(yes&&inside))
                if inside {all+=1;if yes{accepted+=1;oneGood=p}else{oneBad=p}}
            }}
        }
        let g=oneGood!,b=oneBad!
        precondition(CityTerrainZeroCertificate.supportsBatch([g,g]))
        precondition(!CityTerrainZeroCertificate.supportsBatch([]))
        precondition(!CityTerrainZeroCertificate.supportsBatch([g,b]))
        precondition(!CityTerrainZeroCertificate.supportsBatch(Array(repeating:g,count:362)))
        for p in [SIMD2<Float>(.nan,g.y),.init(.infinity,g.y),.init(g.x+0.5,g.y),.init(g.x+1,g.y),.init(4350,g.y),.init(-4350,g.y)]{precondition(!CityTerrainZeroCertificate.supports(origin:p))}
        precondition(accepted==8512&&all==20736)
        print("TERRAIN_ZERO_HOST_PASS allLegalOrigins=\(all) accepted=\(accepted) originalFallback=true")
    }
}
