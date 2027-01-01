import Foundation

/// Original immutable Three geometry, authenticated before one-time allocation.
/// No scene authority or runtime file reads during draw.
struct CityReefWhaleAsset {
    static let vertexCount=890,indexCount=4128
    static let assetSHA="2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110"
    let positions,uv,pigment,indices:Data
    private init(positions:Data,uv:Data,pigment:Data,indices:Data){
        self.positions=positions;self.uv=uv;self.pigment=pigment;self.indices=indices
    }
    static func decode(_ original:Data)throws->Self{
        guard original.count==49_961,CityArchiveDigest.hex(original)==assetSHA,
              let root=try JSONSerialization.jsonObject(with:original) as? [String:Any],
              let geometry=root["mesh"] as? [String:[String:Any]],
              Set(geometry.keys)==Set(["position","uv","pigment","index"])
        else{throw CityReefWhaleSourceError.invalidInput}
        func load(_ key:String,_ count:Int,_ stride:Int,_ hash:String)throws->Data{
            guard let m=geometry[key],m["count"] as? Int==count,
                  m["sha256"] as? String==hash,let encoded=m["b64"] as? String,
                  let bytes=Data(base64Encoded:encoded),bytes.count==count*stride,
                  CityArchiveDigest.hex(bytes)==hash else{throw CityReefWhaleSourceError.invalidInput}
            if key=="index"{
                guard m["type"] as? String=="Uint16Array",bytes.withUnsafeBytes({ b in
                    (0..<count).allSatisfy{Int(UInt16(littleEndian:b.loadUnaligned(fromByteOffset:$0*2,as:UInt16.self)))<vertexCount}
                })else{throw CityReefWhaleSourceError.invalidInput}
            }else{
                guard m["size"] as? Int==stride/4,bytes.withUnsafeBytes({ b in
                    (0..<count*(stride/4)).allSatisfy{
                        Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:$0*4,as:UInt32.self))).isFinite
                    }
                })else{throw CityReefWhaleSourceError.invalidInput}
            }
            return bytes
        }
        let p=try load("position",vertexCount,12,"5191f837aca27ead06477511f2da77a184841f5f5d886acf4a820ac7380defd6")
        let u=try load("uv",vertexCount,8,"d1140ae4a9bdf6f9a91a8a8f0682e0be7aeb13344d0dc2a623e5e2beb118c2e3")
        let c=try load("pigment",vertexCount,12,"c729fff37d3ce9106a55f1037b9101381d901694821420d0cdfe6ac6fb5fd294")
        let i=try load("index",indexCount,2,"c525376a62c218d74ffabe8f4327b146e9f48ef2aff08399847d6e4f89274257")
        return .init(positions:p,uv:u,pigment:c,indices:i)
    }
}
