import Foundation

/// Durable source-compatible finish selection, independent of body-kit,
/// mechanical setup, renderer handle and texture/model revisions. This is
/// NOT a whole garage backup or permission to migrate user preferences.
struct NativeVehicleFinish: Equatable, Codable {
    enum Failure:Error,Equatable {case invalidVehicle,invalidPaint,invalidRim,invalidCoat,unsupportedStripe}
    struct Swatch:Equatable {let name:String;let rgb:UInt32}
    static let paints:[Swatch]=[
        .init(name:"Flare",rgb:0xff3527),.init(name:"Solar",rgb:0xffb521),.init(name:"Lagoon",rgb:0x1af9ec),
        .init(name:"Plasma",rgb:0x8841ff),.init(name:"Sakura",rgb:0xff319e),.init(name:"Pearl",rgb:0xfffaff),.init(name:"Onyx",rgb:0x222033)]
    static let rims:[Swatch]=[.init(name:"Silver",rgb:0xffffff),.init(name:"Graphite",rgb:0x414358),
        .init(name:"Gold",rgb:0xffbe5c),.init(name:"Ice",rgb:0x70fffb)]
    private static let factory:[(Int,Int,UInt32?)]=[
        (0,0,nil),(2,2,nil),(1,1,nil),(5,1,nil),(3,3,nil),(6,2,nil),(5,3,nil),
        (1,1,nil),(5,2,nil),(6,2,nil),(2,1,nil),(3,0,nil),(0,2,nil),(1,1,nil),
        (2,3,nil),(4,0,nil),(5,3,nil),(5,0,nil),(3,3,nil),(0,1,nil),(4,0,nil),
        (6,3,nil),(1,1,nil),(2,2,nil),(5,0,nil),(3,2,nil),(6,1,nil),(1,1,nil),
        (3,3,10048717),(0,1,nil),(6,0,nil),(5,0,12766168),(1,1,nil)
    ]
    let paint:Int
    let rim:Int
    let coat:UInt32?
    let stripe:Bool
    init(paint:Int,rim:Int,coat:UInt32?,stripe:Bool)throws {
        guard Self.paints.indices.contains(paint)else{throw Failure.invalidPaint}
        guard Self.rims.indices.contains(rim)else{throw Failure.invalidRim}
        guard coat.map({$0<=0xffffff}) ?? true else{throw Failure.invalidCoat}
        self.paint=paint;self.rim=rim;self.coat=coat;self.stripe=stripe
    }
    init(from decoder:Decoder)throws {
        let c=try decoder.container(keyedBy:CodingKeys.self)
        try self.init(paint:c.decode(Int.self,forKey:.paint),rim:c.decode(Int.self,forKey:.rim),
                      coat:c.decodeIfPresent(UInt32.self,forKey:.coat),stripe:c.decode(Bool.self,forKey:.stripe))
    }
    static func stock(vehicleID:Int)throws->Self {
        guard factory.indices.contains(vehicleID)else{throw Failure.invalidVehicle}
        let (p,r,c)=factory[vehicleID];return try .init(paint:p,rim:r,coat:c,stripe:false)
    }
    var paintRGB:UInt32 {coat ?? Self.paints[paint].rgb}
    var rimRGB:UInt32 {Self.rims[rim].rgb}
    static func nearestPaint(_ color:UInt32)throws->Int {
        guard color<=0xffffff else{throw Failure.invalidCoat}
        func channels(_ c:UInt32)->SIMD3<Int32>{.init(Int32(c>>16),Int32(c>>8&255),Int32(c&255))}
        let target=channels(color);var best=0,score=Int32.max
        for i in paints.indices {
            let sw=channels(paints[i].rgb),r=target.x-sw.x,g=target.y-sw.y,b=target.z-sw.z
            let d=2*r*r+4*g*g+b*b
            if d<score{best=i;score=d}
        }
        return best
    }
    func selectingPaint(_ i:Int)throws->Self {try .init(paint:i,rim:rim,coat:nil,stripe:stripe)}
    func selectingRim(_ i:Int)throws->Self {try .init(paint:paint,rim:i,coat:coat,stripe:stripe)}
    func custom(_ value:UInt32)throws->Self {try .init(paint:Self.nearestPaint(value),rim:rim,coat:value,stripe:stripe)}
    func togglingStripe()throws->Self {try .init(paint:paint,rim:rim,coat:coat,stripe:!stripe)}
    // The source Reset paint resets the original factory paint, rim and stripe,
    // preserving the separately stored body code and editable vinyl master.
    func reset(vehicleID:Int)throws->Self {try Self.stock(vehicleID:vehicleID)}
    static func parseHex(_ value:String)throws->UInt32 {
        let raw=value.first=="#" ? value.dropFirst():value[...]
        guard raw.utf8.count==6,raw.utf8.allSatisfy({(48...57).contains($0)||(65...70).contains($0)||(97...102).contains($0)}),
              let color=UInt32(raw,radix:16)else{throw Failure.invalidCoat}
        return color
    }
    // Exact Float32 bits from pinned Three.js Color for every 8-bit channel.
    // Conversion happens on selection, not per vertex or frame.
    private static let linearBits:[UInt32]=[
        0x00000000,0x399f22b4,0x3a1f22b4,0x3a6eb40e,0x3a9f22b4,0x3ac6eb61,0x3aeeb40e,0x3b0b3e5d,
        0x3b1f22b4,0x3b33070a,0x3b46eb61,0x3b5b518e,0x3b70f18f,0x3b83e1c6,0x3b8fe616,0x3b9c87fd,
        0x3ba9c9b6,0x3bb7ad6f,0x3bc6354a,0x3bd56360,0x3be539c1,0x3bf5ba71,0x3c0373b6,0x3c0c6153,
        0x3c15a705,0x3c1f45be,0x3c293e6b,0x3c3391f7,0x3c3e4149,0x3c494d44,0x3c54b6c9,0x3c607eb4,
        0x3c6ca5df,0x3c792d22,0x3c830aa9,0x3c89af9f,0x3c9085dc,0x3c978dc6,0x3c9ec7c2,0x3ca63433,
        0x3cadd37d,0x3cb5a602,0x3cbdac21,0x3cc5e63a,0x3cce54ac,0x3cd6f7d5,0x3cdfd010,0x3ce8ddba,
        0x3cf2212d,0x3cfb9ac3,0x3d02a56a,0x3d0798dd,0x3d0ca7e6,0x3d11d2af,0x3d171964,0x3d1c7c30,
        0x3d21fb3c,0x3d2796b2,0x3d2d4ebb,0x3d332381,0x3d39152b,0x3d3f23e4,0x3d454fd2,0x3d4b991d,
        0x3d51ffec,0x3d588468,0x3d5f26b6,0x3d65e6fd,0x3d6cc563,0x3d73c20e,0x3d7add24,0x3d810b65,
        0x3d84b793,0x3d88732e,0x3d8c3e48,0x3d9018f4,0x3d940344,0x3d97fd49,0x3d9c0715,0x3da020ba,
        0x3da44a4a,0x3da883d6,0x3daccd6f,0x3db12727,0x3db5910f,0x3dba0b38,0x3dbe95b3,0x3dc33090,
        0x3dc7dbe0,0x3dcc97b4,0x3dd1641d,0x3dd6412b,0x3ddb2eee,0x3de02d76,0x3de53cd4,0x3dea5d18,
        0x3def8e51,0x3df4d090,0x3dfa23e5,0x3dff885e,0x3e027f06,0x3e05427f,0x3e080ea2,0x3e0ae377,
        0x3e0dc104,0x3e10a753,0x3e13966a,0x3e168e51,0x3e198f0f,0x3e1c98ac,0x3e1fab30,0x3e22c6a1,
        0x3e25eb07,0x3e29186a,0x3e2c4ed0,0x3e2f8e42,0x3e32d6c5,0x3e362862,0x3e39831f,0x3e3ce703,
        0x3e405417,0x3e43ca60,0x3e4749e6,0x3e4ad2af,0x3e4e64c3,0x3e520029,0x3e55a4e7,0x3e595305,
        0x3e5d0a89,0x3e60cb7a,0x3e6495df,0x3e6869be,0x3e6c471f,0x3e702e07,0x3e741e7e,0x3e78188b,
        0x3e7c1c33,0x3e8014bf,0x3e822039,0x3e84308b,0x3e8645b8,0x3e885fc3,0x3e8a7eb0,0x3e8ca281,
        0x3e8ecb3b,0x3e90f8df,0x3e932b72,0x3e9562f6,0x3e979f6f,0x3e99e0e0,0x3e9c274c,0x3e9e72b6,
        0x3ea0c321,0x3ea31890,0x3ea57307,0x3ea7d288,0x3eaa3716,0x3eaca0b6,0x3eaf0f68,0x3eb18332,
        0x3eb3fc15,0x3eb67a14,0x3eb8fd34,0x3ebb8576,0x3ebe12de,0x3ec0a56e,0x3ec33d2a,0x3ec5da14,
        0x3ec87c30,0x3ecb2380,0x3ecdd008,0x3ed081ca,0x3ed338c9,0x3ed5f508,0x3ed8b68a,0x3edb7d52,
        0x3ede4963,0x3ee11abf,0x3ee3f169,0x3ee6cd65,0x3ee9aeb5,0x3eec955b,0x3eef815c,0x3ef272b8,
        0x3ef56974,0x3ef86593,0x3efb6716,0x3efe6e00,0x3f00bd2b,0x3f02460c,0x3f03d1a5,0x3f055ff7,
        0x3f06f104,0x3f0884cd,0x3f0a1b54,0x3f0bb499,0x3f0d509f,0x3f0eef65,0x3f1090ef,0x3f12353d,
        0x3f13dc50,0x3f15862a,0x3f1732cc,0x3f18e237,0x3f1a946e,0x3f1c4970,0x3f1e0140,0x3f1fbbde,
        0x3f21794d,0x3f23398c,0x3f24fc9f,0x3f26c285,0x3f288b41,0x3f2a56d2,0x3f2c253c,0x3f2df67f,
        0x3f2fca9c,0x3f31a194,0x3f337b6a,0x3f35581d,0x3f3737b0,0x3f391a24,0x3f3aff7a,0x3f3ce7b2,
        0x3f3ed2cf,0x3f40c0d2,0x3f42b1bc,0x3f44a58e,0x3f469c49,0x3f4895ef,0x3f4a9280,0x3f4c91ff,
        0x3f4e946c,0x3f5099c9,0x3f52a216,0x3f54ad56,0x3f56bb88,0x3f58ccaf,0x3f5ae0cc,0x3f5cf7df,
        0x3f5f11ea,0x3f612eef,0x3f634eee,0x3f6571e9,0x3f6797e0,0x3f69c0d5,0x3f6becca,0x3f6e1bbf,
        0x3f704db5,0x3f7282ae,0x3f74baab,0x3f76f5ae,0x3f7933b6,0x3f7b74c6,0x3f7db8de,0x3f800000
    ]
    static func linear(_ rgb:UInt32)throws->SIMD4<Float> {
        guard rgb<=0xffffff else{throw Failure.invalidCoat}
        func component(_ n:UInt32)->Float{Float(bitPattern:linearBits[Int(n)])}
        return .init(component(rgb>>16&255),component(rgb>>8&255),component(rgb&255),1)
    }
    struct UniformColors:Equatable {let paint,rim:SIMD4<Float>}
    func preparedColors()throws->UniformColors {
        // Current X34 does not implement the optional stripe/vinyl pass.
        guard !stripe else{throw Failure.unsupportedStripe}
        return try .init(paint:Self.linear(paintRGB),rim:Self.linear(rimRGB))
    }
}
