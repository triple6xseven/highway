import Foundation

/// Exact immutable Three source meshes; no native substitute geometry,
/// renderer install, live collectible authority, or GPU-readiness receipt.
enum CityHeliosLandmarkError:Error,Equatable {case source,layout,invalidView}
struct CityHeliosRailRelicAssets {
    struct Attribute {
        let type:String,itemSize,count:Int,bytes:Data
    }
    struct IndexData {let type:String,count:Int,bytes:Data}
    struct Mesh {
        let id:String,capacity,vertexCount,drawCount:Int
        let attributes:[String:Attribute],indices:IndexData?
    }
    struct Line:Decodable {let vertical:Bool;let street,station,base,lift,period,phase:Double;let ink:UInt32}
    struct Relic:Decodable {let id:Int;let x,z,y:Double;let jump:Bool;let zone:Int}
    struct ShaderPin:Decodable {let material:String;let side:Int;let vertexSHA,fragmentSHA:String}
    private struct WireAttribute:Decodable {
        let itemSize,count:Int;let normalized:Bool;let type,bytes,sha256:String
    }
    private struct WireIndex:Decodable {let type:String;let count:Int;let bytes,sha256:String}
    private struct Range:Decodable {let start,count:Int}
    private struct WireMesh:Decodable {
        let id:String;let capacity,vertexCount:Int;let attributes:[String:WireAttribute];let indices:WireIndex?;let vertexRange:Range
        let groups:[[String:Int]]
    }
    private struct Wire:Decodable {
        let schema:Int;let pin,tree,three:String;let rail,relic:WireMesh;let railSphereRadius:Double
        let lines:[Line],relics:[Relic];let shaders:[String:ShaderPin]
    }
    static let sourceSHA="8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3"
    static let byteCount=61462
    let rail,relic:Mesh
    let railSphereRadius:Double,lines:[Line],relics:[Relic],shaders:[String:ShaderPin]
    static func load(from url:URL)throws->Self {
        let handle=try FileHandle(forReadingFrom:url);defer{try? handle.close()}
        var raw=Data()
        while raw.count<=byteCount {
            guard let part=try handle.read(upToCount:byteCount+1-raw.count),!part.isEmpty else{break}
            raw.append(part)
        }
        return try Self(data:raw)
    }
    init(data:Data)throws{
        guard data.count==Self.byteCount,CityArchiveDigest.hex(data)==Self.sourceSHA else{throw CityHeliosLandmarkError.source}
        let w=try JSONDecoder().decode(Wire.self,from:data)
        guard w.schema==1,w.pin==CityTileGrid.sourceRevision,w.tree==CityTileGrid.sourceTree,w.three=="187",
              w.railSphereRadius.isFinite,w.railSphereRadius==6.9140980034842725,
              w.lines.count==4,w.relics.count==70,w.relics.map(\.id)==Array(0..<70),
              Set(w.shaders.keys)==Set(["rail","relic"]) else{throw CityHeliosLandmarkError.layout}
        rail=try Self.mesh(w.rail,id:"landmark.skyrail",vertices:672,capacity:72,drawCount:1008,attributes:["position":("Float32Array",3),"tint":("Uint8Array",4)],indexed:true)
        relic=try Self.mesh(w.relic,id:"landmark.relics",vertices:636,capacity:70,drawCount:636,attributes:["position":("Float32Array",3),"normal":("Float32Array",3),"uv":("Float32Array",2),"color":("Float32Array",3)],indexed:false)
        guard w.lines.allSatisfy({[$0.street,$0.station,$0.base,$0.lift,$0.period,$0.phase].allSatisfy(\.isFinite)&&$0.period>0&&$0.ink<=0xffffff}),
              w.relics.allSatisfy({[$0.x,$0.y,$0.z].allSatisfy(\.isFinite)}) else{throw CityHeliosLandmarkError.layout}
        railSphereRadius=w.railSphereRadius;lines=w.lines;relics=w.relics;shaders=w.shaders
    }
    private static func mesh(_ w:WireMesh,id:String,vertices:Int,capacity:Int,drawCount:Int,attributes:[String:(String,Int)],indexed:Bool)throws->Mesh {
        guard w.id==id,w.vertexCount==vertices,w.capacity==capacity,w.vertexRange.start==0,w.vertexRange.count==drawCount,w.groups.isEmpty,
             Set(w.attributes.keys)==Set(attributes.keys) else{throw CityHeliosLandmarkError.layout}
        var parsed=[String:Attribute]()
        for (name,(type,item)) in attributes {
            guard let a=w.attributes[name],a.count==vertices*item,a.itemSize==item,a.type==type,!a.normalized,
                 let b=Data(base64Encoded:a.bytes),b.count==a.count*(type=="Float32Array" ? 4:1),CityArchiveDigest.hex(b)==a.sha256
            else{throw CityHeliosLandmarkError.layout}
            if type=="Float32Array" {
                for off in stride(from:0,to:b.count,by:4) {
                    let v=b.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:off,as:UInt32.self)}
                    guard Float(bitPattern:UInt32(littleEndian:v)).isFinite else{throw CityHeliosLandmarkError.layout}
                }
            }
            parsed[name] = .init(type:type,itemSize:item,count:a.count,bytes:b)
        }
        let indices:IndexData?
        if indexed {
            guard let i=w.indices,i.type=="Uint16Array",i.count==drawCount,let b=Data(base64Encoded:i.bytes),b.count==2*drawCount,
                  CityArchiveDigest.hex(b)==i.sha256 else{throw CityHeliosLandmarkError.layout}
            for off in stride(from:0,to:b.count,by:2){
                let v=b.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:off,as:UInt16.self)}
                guard Int(UInt16(littleEndian:v))<vertices else{throw CityHeliosLandmarkError.layout}
            }
            indices = .init(type:i.type,count:i.count,bytes:b)
        }else{guard w.indices==nil else{throw CityHeliosLandmarkError.layout};indices=nil}
        return .init(id:id,capacity:capacity,vertexCount:vertices,drawCount:drawCount,attributes:parsed,indices:indices)
    }
}

/// Source-order carriage tuple is a derived batch-local identity, not a
/// persistent network/world ID. Matrix bytes use actual Three column order.
struct CityHeliosRailInstance {
    let line,direction,train,carriage:Int
    let matrix:[Float],color:SIMD3<Float>
}
enum CityHeliosSkyRailSelection {
    static func sourceRows(assets:CityHeliosRailRelicAssets,x:Double,z:Double,trafficClock:Double,reach:Double,planes:[[Double]])throws->[CityHeliosRailInstance] {
        // Only the proved X41 Eco landscape source envelope. No wider
        // scope, arbitrary camera authority or scene activation.
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
              trafficClock.isFinite,trafficClock>=0,trafficClock<3600,reach==305.76,
              planes.count==6,planes.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)&&abs($0[0]*$0[0]+$0[1]*$0[1]+$0[2]*$0[2]-1)<1e-8})
        else{throw CityHeliosLandmarkError.invalidView}
        // No V8 trig fallback: large positions would exceed the original
        // bounded reference implementation even if wrapping is possible.
        guard abs(x)<=1080,abs(z)<=1080 else{throw CityHeliosLandmarkError.invalidView}
        let trig=PassReferenceTrig.node24LinuxX64,tau=2*Double.pi,spacing=720.0,r=reach+35
        var rows=[CityHeliosRailInstance]()
        rows.reserveCapacity(assets.rail.capacity)
        func visible(_ x:Double,_ y:Double,_ z:Double)->Bool {
            for p in planes {
                if p[0]*x+p[1]*y+p[2]*z+p[3] < -assets.railSphereRadius{return false}
            }
            return true
        }
        for (line,l) in assets.lines.enumerated(){
            let cross=l.vertical ? x:z,along=l.vertical ? z:x
            if abs(CityTileGrid.wrap(l.street-cross))>r{continue}
            // Source uses setHex(ink, LinearSRGBColorSpace): these channels
            // are already linear, not sRGB-decoded a second time.
            let color=SIMD3(Float(Double((l.ink>>16)&255)/255),Float(Double((l.ink>>8)&255)/255),Float(Double(l.ink&255)/255))
            for direction in [-1,1]{
                let dir=Double(direction)
                let f=(trafficClock/l.period+l.phase+(direction<0 ? 0.42:0)).truncatingRemainder(dividingBy:1)
                let center=l.station+dir*spacing*(f-0.94*trig.sin(tau*f)/tau)
                let b=cross+CityTileGrid.wrap(l.street+1.63*dir-cross)
                for train in -1...1{
                    let mid=along+CityTileGrid.wrap(center+spacing*Double(train)-along)
                    if (mid-along)*(mid-along)+(b-cross)*(b-cross)>r*r{continue}
                    for carriage in -1...1{
                        let a=mid+Double(carriage)*11.05*dir
                        let y=l.base+l.lift*(1-trig.cos((a-l.station)*tau/spacing))
                        if !visible(l.vertical ? b:a,y,l.vertical ? a:b){continue}
                        let slope=l.lift*tau/spacing*trig.sin((a-l.station)*tau/spacing)
                        let d=dir/sqrt(1+slope*slope),h=slope*d
                        let m:[Double]=l.vertical ? [0,h,d,0, 0,d*dir,-h*dir,0, -dir,0,0,0, b,y,a,1]:
                            [d,h,0,0, -h*dir,d*dir,0,0, 0,0,dir,0, a,y,b,1]
                        rows.append(.init(line:line,direction:direction,train:train,carriage:carriage,matrix:m.map(Float.init),color:color))
                    }
                }
            }
        }
        guard rows.count<=assets.rail.capacity else{throw CityHeliosLandmarkError.layout}
        return rows
    }
    static func bytes(_ words:[Float])->Data {
        var result=Data();result.reserveCapacity(words.count*4)
        for word in words{var le=word.bitPattern.littleEndian;withUnsafeBytes(of:&le){result.append(contentsOf:$0)}}
        return result
    }
    static func matrixBytes(_ rows:[CityHeliosRailInstance])->Data {bytes(rows.flatMap(\.matrix))}
    static func colorBytes(_ rows:[CityHeliosRailInstance])->Data {bytes(rows.flatMap{[$0.color.x,$0.color.y,$0.color.z]})}
}
