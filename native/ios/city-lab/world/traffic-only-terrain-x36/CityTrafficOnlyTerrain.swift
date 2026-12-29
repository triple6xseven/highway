import Foundation

/// Immutable source-locked City v4 BASE elevation only, for moving NPC
/// contacts. This is intentionally not a player world, CityTileWindow,
/// floor authority, collider registry, or capability to enter a tile.
/// Its hash and shape are fixed, not chosen by the caller.
final class CityTrafficOnlyTerrain {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let byteCount = 1_049_904
    static let sha256 = "b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9"
    static let originalSHA256 = "d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090"
    private static let width = 720, columns = 364, mapOffset = 144, dataOffset = 1584
    private let sealed:Data

    static func load(from url:URL)throws->CityTrafficOnlyTerrain {
        let handle=try FileHandle(forReadingFrom:url)
        defer {try? handle.close()}
        var bytes=Data()
        while bytes.count<=byteCount {
            let count=min(32*1024,byteCount+1-bytes.count)
            guard let part=try handle.read(upToCount:count),!part.isEmpty else{break}
            bytes.append(part)
        }
        guard bytes.count==byteCount else{throw CityTileError.invalidPayload}
        return try CityTrafficOnlyTerrain(data:bytes)
    }

    init(data:Data)throws {
        guard data.count==Self.byteCount else{throw CityTileError.invalidPayload}
        // Take an owned copy before sealing, even if a caller supplied
        // externally aliased NSData/bytesNoCopy memory. Never map a file
        // that could be modified behind a retained immutable terrain.
        let copy=data.withUnsafeBytes{Data(bytes:$0.baseAddress!,count:$0.count)}
        guard CityArchiveDigest.hex(copy)==Self.sha256 else{throw CityTileError.unsupportedSource}
        try copy.withUnsafeBytes{raw in
            guard String(bytes:raw.prefix(8),encoding:.ascii)=="HWNTEL1\u{0}",
                  String(bytes:raw[32..<72],encoding:.ascii)==Self.sourceRevision,
                  String(bytes:raw[72..<112],encoding:.ascii)==Self.sourceTree else{throw CityTileError.unsupportedSource}
            for (i,v) in [1,4,Self.width,2160,3,Self.columns].enumerated(){
                guard UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:8+i*4,as:UInt32.self))==UInt32(v)
                else{throw CityTileError.invalidGeometry}
            }
            // Source dictionary IDs are first-occurrence canonical order.
            var seen=0
            for i in 0..<Self.width{
                let c=Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:Self.mapOffset+2*i,as:UInt16.self)))
                guard c<Self.columns,c<=seen else{throw CityTileError.invalidIdentity}
                if c==seen{seen+=1}
            }
            guard seen==Self.columns else{throw CityTileError.invalidIdentity}
        }
        sealed=copy
    }

    /// atlas.js elevation(), not floorAt()/axle ground. Calling this never
    /// opens a player tile. Keep the existing player lease and world-floor
    /// admission checks independently in the vehicle/session kernel.
    @inline(__always) func baseElevation(x:Double,z:Double)throws->Double {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate
        else{throw CityTileError.invalidCoordinate}
        let u=(CityTileGrid.wrap(x)+1080)/3,v=(CityTileGrid.wrap(z)+1080)/3
        let i=Int(floor(u)),j=Int(floor(v)),a=u-Double(i),b=v-Double(j)
        let l=i%Self.width,r=(i+1)%Self.width,top=j%Self.width,bottom=(j+1)%Self.width
        return sealed.withUnsafeBytes{(raw:UnsafeRawBufferPointer)->Double in
            @inline(__always) func col(_ x:Int)->Int{
                Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:Self.mapOffset+2*x,as:UInt16.self)))
            }
            @inline(__always) func h(_ col:Int,_ row:Int)->Double{
                let off=Self.dataOffset+4*(row*Self.columns+col)
                return Double(Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:off,as:UInt32.self))))
            }
            let left=col(l),right=col(r),h10=h(right,top),h01=h(left,bottom)
            let edge=a*h10+b*h01
            if a+b<=1{return edge+h(left,top)*(1-a-b)}
            return (1-b)*h10+(1-a)*h01+(a+b-1)*h(right,bottom)
        }
    }
}
