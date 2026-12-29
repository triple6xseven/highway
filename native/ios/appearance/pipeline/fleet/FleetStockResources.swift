// One persistent source catalogue and a transactionally replaced, bounded set
// of stock mesh buffers. No simulation, ownership/unlock changes or new view.
import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum FleetStockError: Error { case catalog, descriptor, bounds, digest, layout, vehicle, upload, read }

struct FleetStockAsset: Decodable {
    let kind: String
    let vertexCount, indexCount, byteCount: Int
    var layout: Int {
        switch kind {
        case "stock.finish": return 1
        case "lamp.additive": return 2
        case "zxc.glazing": return 3
        default: return 0
        }
    }
    var stride: Int { switch layout { case 1:return 28; case 2:return 24; case 3:return 32; default:return 0 } }
}

struct FleetStockCar: Decodable {
    let vehicleID: Int
    let name, displayName, paint, rim, shaderProfile: String
    let body, wheel, closeWheel, optic: String
    let bodyWorld, wheelWorld, opticWorld: [Float]
    let restWheelMatrices: [[Float]]
    // Original half-open [firstIndex,endIndex) pairs in the body index stream.
    let wingCuts: [Int]
    let exhaust: [[Float]]
    let exhaustSide: Int
}

struct FleetStockCatalog: Decodable {
    static let expectedSHA256="c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8"
    let format,sourceTree: String
    let version,threeRevision: Int
    let vehicles: [FleetStockCar]
    let assets: [String:FleetStockAsset]

    static func checked(_ data:Data, sha256:(Data)->String)throws->Self {
        guard data.count>0 && data.count<=196608 else { throw FleetStockError.bounds }
        guard sha256(data)==expectedSHA256 else { throw FleetStockError.digest }
        let c=try JSONDecoder().decode(Self.self,from:data)
        guard c.format=="HighwayStockFleet", c.version==1, c.threeRevision==187,
              c.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf", c.vehicles.count==33,
              c.assets.count==130 else{throw FleetStockError.catalog}
        for (key,a) in c.assets {
            guard key.utf8.count==64, key.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }),
                  a.layout>0, (1...32768).contains(a.vertexCount), (3...196608).contains(a.indexCount),
                  a.indexCount%3==0, a.byteCount==128+a.stride*a.vertexCount+2*a.indexCount else{throw FleetStockError.descriptor}
        }
        var used=Set<String>()
        for (id,car) in c.vehicles.enumerated(){
            let matrices=[car.bodyWorld,car.wheelWorld,car.opticWorld]+car.restWheelMatrices
            guard car.vehicleID==id, !car.name.isEmpty, !car.displayName.isEmpty, car.restWheelMatrices.count==4,
                  matrices.allSatisfy({ $0.count==16 && $0.allSatisfy({$0.isFinite}) }),
                  let body=c.assets[car.body], body.layout==1, c.assets[car.wheel]?.layout==1, c.assets[car.closeWheel]?.layout==1,
                  c.assets[car.optic]?.layout==(id==31 ? 3:2), car.shaderProfile==(id==31 ? "zxc.period.dry":"legacy.dry"),
                  car.wingCuts.count%2==0, car.wingCuts.count<=32,
                  car.wingCuts.allSatisfy({ $0>=0 && $0<=body.indexCount && $0%3==0 }),
                  zip(car.wingCuts,car.wingCuts.dropFirst()).allSatisfy({$0.0<$0.1}),
                  !car.exhaust.isEmpty, car.exhaust.allSatisfy({$0.count==3 && $0.allSatisfy({$0.isFinite})})
                  else{throw FleetStockError.vehicle}
            used.formUnion([car.body,car.wheel,car.closeWheel,car.optic])
        }
        guard used==Set(c.assets.keys) else{throw FleetStockError.catalog}
        return c
    }
}

// Bounded preflight and content identity are checked before allocating a GPU
// buffer. Swift Data slices may have a nonzero startIndex; use raw byte offsets.
struct FleetStockGeometry {
    static let headerBytes=128
    let descriptor:FleetStockAsset
    let vertexOffset,indexOffset:Int
    init(_ data:Data, descriptor a:FleetStockAsset, digest:String, sha256:(Data)->String)throws{
        guard (1...32768).contains(a.vertexCount), (3...196608).contains(a.indexCount),
              a.indexCount%3==0, a.layout>0, data.count==128+a.stride*a.vertexCount+2*a.indexCount,
              data.count==a.byteCount else{throw FleetStockError.bounds}
        guard sha256(data)==digest else{throw FleetStockError.digest}
        let indexStart=128+a.stride*a.vertexCount
        try data.withUnsafeBytes { (b:UnsafeRawBufferPointer) in
            func u16(_ i:Int)->Int { Int(b[i]) | Int(b[i+1])<<8 }
            func u32(_ i:Int)->Int { u16(i) | u16(i+2)<<16 }
            guard b.prefix(8).elementsEqual("HWNMESH1".utf8), u16(8)==1,u16(10)==128,u32(12)==4,
                  u32(16)==a.vertexCount,u32(20)==a.indexCount,u16(24)==a.stride,u16(26)==2,
                  u32(28)==128,u32(32)==indexStart,u32(36)==data.count,u32(108)==0x464c5400+a.layout,
                  b[96..<108].allSatisfy({$0==0}),b[112..<128].allSatisfy({$0==0}) else{throw FleetStockError.layout}
            for offset in Swift.stride(from:indexStart,to:b.count,by:2) where u16(offset)>=a.vertexCount{
                throw FleetStockError.bounds
            }
        }
        descriptor=a;vertexOffset=128;indexOffset=indexStart
    }
}

struct FleetStockPart<Resource>{
    let digest:String, geometry:FleetStockGeometry, resource:Resource
}

struct FleetStockPrepared<Resource>{
    let car:FleetStockCar, closeWheels:Bool
    let body,wheel,optics:FleetStockPart<Resource>
}

// Call only on the owning preparation queue (never per frame). Returned
// snapshots are immutable. Renderers keep one as long as a command needs it.
// No all-fleet cache; identical selections do no IO, parsing or uploading.
final class FleetStockSelection<Resource>{
    private(set) var current:FleetStockPrepared<Resource>?
    private let catalog:FleetStockCatalog
    private let sha256:(Data)->String
    init(catalog:FleetStockCatalog,sha256:@escaping(Data)->String){ self.catalog=catalog;self.sha256=sha256 }

    @discardableResult
    func select(vehicleID:Int,closeWheels:Bool,read:(String,Int)throws->Data,upload:(Data,FleetStockGeometry)throws->Resource)throws->FleetStockPrepared<Resource>{
        guard catalog.vehicles.indices.contains(vehicleID) else{throw FleetStockError.vehicle}
        if let old=current, old.car.vehicleID==vehicleID && old.closeWheels==closeWheels{return old}
        let car=catalog.vehicles[vehicleID]
        func load(_ hash:String)throws->FleetStockPart<Resource>{
            if let old=current {
                if hash==old.body.digest{return old.body}
                if hash==old.wheel.digest{return old.wheel}
                if hash==old.optics.digest{return old.optics}
            }
            guard let d=catalog.assets[hash] else{throw FleetStockError.descriptor}
            let b=try read(hash,d.byteCount)
            let g=try FleetStockGeometry(b,descriptor:d,digest:hash,sha256:sha256)
            return try FleetStockPart(digest:hash,geometry:g,resource:upload(b,g))
        }
        let next=try FleetStockPrepared(car:car,closeWheels:closeWheels,body:load(car.body),
                                      wheel:load(closeWheels ? car.closeWheel:car.wheel),optics:load(car.optic))
        current=next
        return next
    }
    func retire(){current=nil}
}

// Caps work even for a missing, truncated, or replaced file. Never read an
// arbitrary length into memory and never derive a path from a vehicle name.
enum FleetStockFiles {
    static func read(url:URL,limit:Int)throws->Data{
        guard limit>0 && limit<=2*1024*1024 else{throw FleetStockError.bounds}
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        var result=Data()
        while result.count<=limit {
            guard let next=try f.read(upToCount:min(65536,limit+1-result.count)),!next.isEmpty else{break}
            result.append(next)
        }
        guard result.count<=limit else{throw FleetStockError.bounds}
        return result
    }
}
#if canImport(CryptoKit)
extension FleetStockFiles{
    static func sha256(_ data:Data)->String{SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
}
#endif
