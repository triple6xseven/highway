import Foundation

/// Offline data contract for the existing print link. Never changes discovery, signaling,
/// scheduler, authority, caches, or sends a packet. JavaScript offsets count UTF-16 code units.
struct VinylChunk {
    let printID:String, seat:Int, at:Int, size:Int, units:[UInt16]
}
struct VinylPull {
    static let step = 2304
    let printID:String
    private(set) var via:Int
    private(set) var offset = 0
    private var size:Int?
    private var buffer:[UInt16] = []
    private(set) var complete = false
    init(_ printID:String, via:Int)throws {
        guard NativeVinyl.printID(printID),(0...3).contains(via) else{throw VinylFault.invalid}
        self.printID=printID; self.via=via
    }
    /// Explicit advertisement/route change. Do not splice a departed sender's prefix.
    mutating func restart(via seat:Int)throws {
        guard (0...3).contains(seat) else{throw VinylFault.invalid}
        via=seat; offset=0; size=nil; buffer=[]; complete=false
    }
    mutating func receive(_ c:VinylChunk)throws -> NativeVinyl.Wire? {
        guard !complete,c.printID==printID,c.seat==via,c.at==offset,c.at % Self.step == 0,
              (1...NativeVinyl.maxWireBytes).contains(c.size),size == nil || size == c.size,c.at<c.size,
              c.units.count == min(Self.step,c.size-c.at) else {throw VinylFault.invalid}
        if size == nil { buffer.reserveCapacity(c.size); size=c.size }
        buffer.append(contentsOf:c.units);offset += c.units.count
        if offset < c.size {return nil}
        complete=true
        defer{buffer=[]}
        let text=String(decoding:buffer,as:UTF16.self)
        guard text.utf16.elementsEqual(buffer) else{throw VinylFault.invalid}
        return try NativeVinyl.decodeWire(text)
    }
}

extension NativeVinyl {
    /// Expand original 4-bit channels only on demand. A remote raster is display-only, never an editor master.
    static func expandRuns(side:Int,triples:Data)throws -> Data {
        guard [512,256,128].contains(side), !triples.isEmpty,triples.count<=49152,triples.count%3==0 else{throw VinylFault.invalid}
        var out=Data();out.reserveCapacity(side*side*4)
        for k in stride(from:0,to:triples.count,by:3) {
            let i=triples.startIndex+k,n=Int(triples[i])+1,a=triples[i+1],b=triples[i+2]
            guard n<=(side*side*4-out.count)/4 else{throw VinylFault.invalid}
            let pixel:[UInt8]=[(a>>4)*17,(a&15)*17,(b>>4)*17,(b&15)*17]
            for _ in 0..<n{out.append(contentsOf:pixel)}
        }
        guard out.count==side*side*4 else{throw VinylFault.invalid};return out
    }
}

/// Source PrintCache policy: eight compact validated records, insertion refreshes, lookup doesn't.
/// No implicit transport, GPU resources, or design writes.
struct VinylWireCache {
    private var order:[String]=[], texts:[String:String]=[:]
    var count:Int{texts.count}
    func text(for id:String)->String?{texts[id]}
    mutating func put(_ id:String,_ text:String)throws {
        guard NativeVinyl.printID(id) else{throw VinylFault.invalid}
        _=try NativeVinyl.decodeWire(text)
        order.removeAll{$0==id};order.append(id);texts[id]=text
        if order.count>8{texts.removeValue(forKey:order.removeFirst())}
    }
}
