import Foundation
#if canImport(Metal)
import Metal
#endif
@main struct AtlasChecks {
    static func main() throws {
        let base = URL(fileURLWithPath:CommandLine.arguments[1]),d = try Data(contentsOf:base.appendingPathComponent("street-atlas.v1.json")),p = try Data(contentsOf:base.appendingPathComponent("StreetAdverts.rgba8"))
        let a = try CityStreetAdvertAtlas(descriptor:d,payload:p)
        var negatives = 0
        func rejects<T>(_ f:() throws -> T) { do { _ = try f(); fatalError("mutant accepted") } catch { negatives += 1 } }
        for i in [0,256,d.count-1] { var bad=d;bad[i]^=1;rejects{try CityStreetAdvertAtlas(descriptor:bad,payload:p)} }
        rejects{try CityStreetAdvertAtlas(descriptor:d,payload:p.dropLast())}; rejects{try CityStreetAdvertAtlas(descriptor:d,payload:p+Data([0]))}
        var all = Data()
        for l in a.levels { try a.withMip(l.level) { k,b in precondition(k.bytes==b.count);all.append(contentsOf:b) };var bad=p;bad[l.offset+l.bytes-1]^=1;rejects{try CityStreetAdvertAtlas(descriptor:d,payload:bad)} }
        precondition(all==p);for i in [-1,11,Int.max] { rejects{try a.withMip(i){ _,_ in () }} }
        for k:UInt8 in [0,1,2,4,5,6,7,8,9,255]{rejects{try CityStreetAdvertAtlas.uv(assetID:"city.street.kiosk",materialKind:k,tile:.zero)}}
        for bad in ["city.street.board","city.street.farLamp","city.traffic.kiosk","city.street.kiosk2",""] { rejects{try CityStreetAdvertAtlas.uv(assetID:bad,materialKind:3,tile:.zero)} }
        for v:Float in [.nan,.infinity,-.infinity]{rejects{try CityStreetAdvertAtlas.uv(assetID:"city.street.kiosk",materialKind:3,tile:.init(v,0))};rejects{try CityStreetAdvertAtlas.uv(assetID:"city.street.kiosk",materialKind:3,tile:.init(0,v))}}
        for j in 0...128 {let uv = try CityStreetAdvertAtlas.uv(assetID:"city.street.kiosk",materialKind:3,tile:SIMD2<Float>(0.75,Float(j)/128));precondition(uv.x==0.75 && uv.y == 0.25 + Float(j)/1024)}
        // A buggy borrower of external storage would see the caller's mutation after authentication.
        let heap=UnsafeMutableRawPointer.allocate(byteCount:p.count,alignment:8);defer{heap.deallocate()};p.withUnsafeBytes{heap.copyMemory(from:$0.baseAddress!,byteCount:p.count)}
        let external=Data(bytesNoCopy:heap,count:p.count,deallocator:.none)
        let safe=try CityStreetAdvertAtlas(descriptor:d,payload:external);let old=p[0];heap.storeBytes(of:old^1,as:UInt8.self);try safe.withMip(0){_,b in precondition(b[0]==old)}
        #if canImport(Metal)
        guard let device=MTLCreateSystemDefaultDevice() else {throw CityStreetAtlasError.missingDeviceResource}
        let actual = try CityStreetAdvertMetal(device:device,atlas:a)
        for l in a.levels {var bytes = Data(count:l.bytes); bytes.withUnsafeMutableBytes{b in actual.texture.getBytes(b.baseAddress!,bytesPerRow:l.width*4,from:MTLRegionMake2D(0,0,l.width,l.height),mipmapLevel:l.level)};precondition(bytes==p[l.offset..<(l.offset+l.bytes)])}
        print("ACTUAL Apple Metal texture resource returned all 11 exact mip levels; no draw.")
        #endif
        print("native exact atlas: \(all.count) RGBA bytes, \(a.levels.count) levels, 129 UVs, \(negatives) rejections, alias isolation PASS")
    }
}
