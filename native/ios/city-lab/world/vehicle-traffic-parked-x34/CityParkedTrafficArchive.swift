import Foundation

/// Complements the sealed original moving mesh archive. Parked cars use four
/// different authored silhouettes and the facade shader, never a moving sedan
/// approximation. One immutable registry for the actual physical parked IDs.
enum CityParkedTrafficError:Error,Equatable {case source,invalidQuery,invalidHistory,stale,retired,material,gpu}
struct CityParkedTrafficArchive {
    static let sourceSHA256="8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2",payloadBytes=57181
    static let vertexSHA="94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db"
    static let fragmentSHA="a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7"
    struct Site {
        let color:Int
        let basis:[SIMD4<Float>]
        fileprivate init(color:Int,basis:[SIMD4<Float>]){self.color=color;self.basis=basis}
    }
    struct Model {
        let color,vertexCount,indexCount,vertexOffset,indexOffset:Int
        let modes:[Int]
        fileprivate init(color:Int,vertexCount:Int,indexCount:Int,vertexOffset:Int,indexOffset:Int,modes:[Int]){
            self.color=color;self.vertexCount=vertexCount;self.indexCount=indexCount;self.vertexOffset=vertexOffset;self.indexOffset=indexOffset;self.modes=modes
        }
    }
    let sites:[Site],models:[Model]
    /// Packed exact Float32 xyz + four source UInt8 tint lanes, then exact
    /// local UInt16 indices. All four variants share ONE immutable vertex
    /// allocation and ONE immutable index allocation; source index order
    /// and vertexOffset remain stable across every frame and wrap.
    let vertices,indices:Data
    init(data:Data,registry:CityTrafficRegistry)throws {
        guard data.count==Self.payloadBytes,CityArchiveDigest.hex(data)==Self.sourceSHA256,
              registry.parked.count==63,registry.slots.flatMap(\.ids)==Array(0..<63) else{throw CityParkedTrafficError.source}
        var cursor=0
        func take(_ n:Int)throws->Data {
            guard n>=0,cursor<=data.count,n<=data.count-cursor else{throw CityParkedTrafficError.source}
            let start=cursor;cursor+=n;return data.subdata(in:start..<cursor)
        }
        func byte()throws->Int{Int(try take(1)[0])}
        func u16()throws->Int{let a=try take(2);return Int(a[0])+Int(a[1])*256}
        func float()throws->Float {let a=try take(4);return a.withUnsafeBytes{Float(bitPattern:UInt32(littleEndian:$0.loadUnaligned(as:UInt32.self)))}}
        func hex(_ n:Int)throws->String{try take(n).map{String(format:"%02x",$0)}.joined()}
        guard try take(8)==Data("HCPARK01".utf8),try hex(20)==CityTileGrid.sourceRevision,try hex(20)==CityTileGrid.sourceTree,
              try hex(32)==Self.vertexSHA,try hex(32)==Self.fragmentSHA,try byte()==4,try byte()==63 else{throw CityParkedTrafficError.source}
        var local=[Site]();local.reserveCapacity(63)
        for id in 0..<63 {
            let color=try byte();guard (0..<4).contains(color),registry.parked[id].id==id else{throw CityParkedTrafficError.source}
            let b=try (0..<3).map{_ in try SIMD4(float(),float(),float(),float())}
            let c=b[0].x,s=b[2].x
            guard b.count==3,b[0].y==0,b[0].z == -s,b[0].w==0,b[1]==SIMD4(0,1,0,0),b[2].y==0,b[2].z==c,b[2].w==0,
                  c.isFinite,s.isFinite,abs(Double(c)*Double(c)+Double(s)*Double(s)-1)<1e-6 else{throw CityParkedTrafficError.source}
            // Validate sealed precomputed original V8/Three Float32 basis
            // against physical authored orientation (no per-frame trig).
            let car=registry.parked[id],angle=car.angle+(car.side<0 ? Double.pi:0)
            guard abs(Double(c)-cos(angle))<1e-6,abs(Double(s)-sin(angle))<1e-6 else{throw CityParkedTrafficError.source}
            local.append(.init(color:color,basis:b))
        }
        var vb=Data(),ib=Data(),assets=[Model]();vb.reserveCapacity(2840*16);ib.reserveCapacity(4260*2)
        for k in 0..<4 {
            let nvExpected=k==2 ? 728:704,niExpected=nvExpected/4*6
            guard try byte()==k,try u16()==nvExpected,try u16()==niExpected else{throw CityParkedTrafficError.source}
            let v=try take(nvExpected*16),i=try take(niExpected*2)
            var modes=[Int](repeating:0,count:8)
            try v.withUnsafeBytes{b in for n in 0..<nvExpected {
                let offset=n*16
                for word in 0..<3 {let f=Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:offset+word*4,as:UInt32.self)));guard f.isFinite,abs(f)<4 else{throw CityParkedTrafficError.source}}
                let mode=Int(b[offset+15]);guard mode==0 || mode==2 || mode==7 else{throw CityParkedTrafficError.source};modes[mode]+=1
            }}
            guard modes==[368,0,96,0,0,0,0,k==2 ? 264:240] else{throw CityParkedTrafficError.source}
            try i.withUnsafeBytes{b in for n in 0..<niExpected {
                let expected=(n/6)*4+[0,1,2,0,2,3][n%6]
                guard Int(UInt16(littleEndian:b.loadUnaligned(fromByteOffset:n*2,as:UInt16.self)))==expected else{throw CityParkedTrafficError.source}
            }}
            assets.append(.init(color:k,vertexCount:nvExpected,indexCount:niExpected,vertexOffset:vb.count,indexOffset:ib.count,modes:modes));vb.append(v);ib.append(i)
        }
        guard cursor==data.count,vb.count==2840*16,ib.count==4260*2 else{throw CityParkedTrafficError.source}
        sites=local;models=assets;vertices=vb;indices=ib
    }
}

/// The integrator may hold this once beside the existing traffic scene owner.
/// No copied moving vertex buffers, legacy physics, or per-frame mesh decoding.
struct CityTrafficVisualMeshRegistryX34 {
    let physical:CityTrafficRegistry,moving:CityTrafficMeshArchive,parked:CityParkedTrafficArchive
    init(physical:CityTrafficRegistry,moving:CityTrafficMeshArchive,parkedBytes:Data)throws {
        self.physical=physical;self.moving=moving;parked=try .init(data:parkedBytes,registry:physical)
    }
}
