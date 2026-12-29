import Foundation

/// Five exact source contact strips for read-only ordinary base-height and
/// curb probes from a *separately authenticated* qualified Helios center.
/// Cannot create, admit, replace or impersonate any CityTileWindow, query
/// an actual player floor, install walls, street props, or open a new tile.
/// Callers still must verify the live/leased center through the existing
/// world owner before using this numerical support.
final class CityHeliosContactHalo {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let bytes = 4252
    static let sha256 = "b60206104bce55c67a2ea99afd12fedcf8cea622d243465e432be545a9847a03"
    private static let header=112,stride=828
    // Coordinates of 5×41 lattice. Extra far lattice column supports the
    // exact interpolation at the inclusive 9m endpoint, not 12m admission.
    private static let strips:[(center:Int,foreign:Int,x0:Int,z0:Int)] = [
        (133,132,-252,-240),(136,137,240,-240),(151,150,-252,-120),
        (154,155,240,-120),(190,191,240,120)
    ]
    private let sealed:Data

    static func load(from url:URL)throws->CityHeliosContactHalo {
        let handle=try FileHandle(forReadingFrom:url)
        defer {try? handle.close()}
        var data=Data()
        while data.count<=bytes {
            guard let part=try handle.read(upToCount:bytes+1-data.count),!part.isEmpty else {break}
            data.append(part)
        }
        guard data.count==bytes else{throw CityTileError.invalidPayload}
        return try CityHeliosContactHalo(data:data)
    }
    init(data:Data)throws{
        guard data.count==Self.bytes else{throw CityTileError.invalidPayload}
        let copy=data.withUnsafeBytes{Data(bytes:$0.baseAddress!,count:$0.count)}
        guard CityArchiveDigest.hex(copy)==Self.sha256 else{throw CityTileError.unsupportedSource}
        try copy.withUnsafeBytes{raw in
            guard String(bytes:raw.prefix(8),encoding:.ascii)=="HWHALO1\u{0}",
                  String(bytes:raw[32..<72],encoding:.ascii)==Self.sourceRevision,
                  String(bytes:raw[72..<112],encoding:.ascii)==Self.sourceTree else{throw CityTileError.unsupportedSource}
            for (i,v) in [1,4,5,41,5,9].enumerated(){
                guard UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:8+i*4,as:UInt32.self))==UInt32(v)
                else{throw CityTileError.invalidGeometry}
            }
            for (i,s) in Self.strips.enumerated(){
                let o=Self.header+i*Self.stride
                guard Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:o,as:UInt16.self)))==s.center,
                      Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:o+2,as:UInt16.self)))==s.foreign,
                      Int(Int16(littleEndian:raw.loadUnaligned(fromByteOffset:o+4,as:Int16.self)))==s.x0,
                      Int(Int16(littleEndian:raw.loadUnaligned(fromByteOffset:o+6,as:Int16.self)))==s.z0
                else{throw CityTileError.invalidIdentity}
            }
        }
        sealed=copy
    }

    private func witness(centerX:Double,centerZ:Double,x:Double,z:Double)throws->(off:Int,i:Int,j:Int,a:Double,b:Double) {
        let center=try CityTileGrid.canonical(centerX,centerZ),target=try CityTileGrid.canonical(x,z)
        // Compare against the same source planner endpoint arithmetic,
        // rather than subtracting rounded endpoints from one another.
        guard let k=Self.strips.firstIndex(where:{$0.center==center.id && $0.foreign==target.id}),
              target.x>=center.x-9,target.x<=center.x+9,target.z>=center.z-9,target.z<=center.z+9
        else{throw CityTileError.unavailableTile}
        let s=Self.strips[k]
        let u=(target.x+1080)/3,v=(target.z+1080)/3,I=Int(floor(u)),J=Int(floor(v))
        let i=I-(s.x0+1080)/3,j=J-(s.z0+1080)/3
        guard (0..<4).contains(i),(0..<40).contains(j)else{throw CityTileError.unavailableTile}
        return (Self.header+k*Self.stride+8,i,j,u-Double(I),v-Double(J))
    }
    /// Exact atlas.js base elevation. This cannot stand in for floorAt.
    func baseElevation(centerX:Double,centerZ:Double,x:Double,z:Double)throws->Double{
        let p=try witness(centerX:centerX,centerZ:centerZ,x:x,z:z)
        return sealed.withUnsafeBytes{raw in
            @inline(__always) func h(_ dx:Int,_ dz:Int)->Double {
                let off=p.off+4*((p.j+dz)*5+p.i+dx)
                return Double(Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:off,as:UInt32.self))))
            }
            let a=p.a,b=p.b,h10=h(1,0),h01=h(0,1)
            let edge=a*h10+b*h01
            if a+b<=1{return edge+h(0,0)*(1-a-b)}
            return (1-b)*h10+(1-a)*h01+(a+b-1)*h(1,1)
        }
    }
    /// The five source strips are paved, with no trail or gate. Their
    /// nearest grid street is <=9m, and the original curb ring starts at
    /// 10.43m. No arbitrary nonqualified curb/loose-surface assumption.
    func curbHeight(centerX:Double,centerZ:Double,x:Double,z:Double)throws->Double {
        _=try witness(centerX:centerX,centerZ:centerZ,x:x,z:z)
        return 0
    }
}
