import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Actual four-owner Helios ground mesh receipt. Visual data only: no floor,
/// road collision, water mesh, scenery, play state or cache/Metal ownership.
enum CityTerrainError:Error,Equatable {case invalidSource,invalidPayload,invalidPatch,invalidTopology,invalidSeam,invalidMaterial,unavailablePatch}
struct CityTerrainManifest:Decodable {
    struct Template:Decodable,Equatable {let id:String;let offsetBytes,indexCount:Int}
    struct Patch:Decodable,Equatable {
        let id:Int,key:String,owner:Int
        let centerX,centerZ:Double
        let topology:String,offsetBytes,vertexCount:Int
        let low,high:Double
        let districtFinish:Bool
        var vertexRange:Range<Int> {offsetBytes..<(offsetBytes+vertexCount*12)}
        /// The exact original nearest periodic image, not a new tile/ID.
        func nearestImage(x:Double,z:Double)throws->(Float,Float) {
            _=try CityTileGrid.canonical(x,z)
            return (Float(x+CityTileGrid.wrap(centerX-x)),Float(z+CityTileGrid.wrap(centerZ-z)))
        }
    }
    struct Material:Decodable {
        struct Texture:Decodable,Equatable {
            let id:String,width,height,byteCount:Int,sha256,format,wrap,mag,min:String,mipmaps:Bool,role:String
        }
        let id:String,sourceFiles:[String:String],vertexShaderSHA256,fragmentShaderSHA256,insideDefine,outerDefine,colorPipeline:String
        let textures:[Texture],unqualified:[String]
    }
    let schema,cityVersion:Int,sourceRevision,sourceTree,threeRevision,units,axes,vertexLayout,indexLayout:String
    let vertexBytes,indexBytes:Int,vertexSHA256,indexSHA256:String
    let templates:[Template],patches:[Patch],material:Material
}

/// The two index templates are shared by all patches. GPU clients can bind
/// the exact immutable buffer plus the per-patch byte offset. Sources' stock
/// fragment/vertex GLSL are preserved as reference, not a native Metal shader.
struct CityTerrainPack {
    let manifest:CityTerrainManifest
    let vertices,indices:Data
    let sourceVertexShader,sourceFragmentShader:Data
    private let byID:[Int:CityTerrainManifest.Patch]
    private let byOwner:[Int:[CityTerrainManifest.Patch]]
    private let byTopology:[String:CityTerrainManifest.Template]
    static let vertexStride=12,indexStride=2,maxManifestBytes=24*1024,maxShaderBytes=64*1024
    static let totalVertexBytes=63696,totalIndexBytes=4812
    var residentMeshPayloadBytes:Int {vertices.count+indices.count}
    func patch(_ id:Int)throws->CityTerrainManifest.Patch {
        guard let p=byID[id] else{throw CityTerrainError.unavailablePatch};return p
    }
    func patches(owner:Int)throws->[CityTerrainManifest.Patch] {
        guard let p=byOwner[owner]else{throw CityTerrainError.unavailablePatch};return p
    }
    func template(for patch:CityTerrainManifest.Patch)throws->CityTerrainManifest.Template {
        guard byID[patch.id]==patch,let t=byTopology[patch.topology]else{throw CityTerrainError.unavailablePatch};return t
    }
    func vertex(patch:CityTerrainManifest.Patch,index:Int)throws->SIMD3<Float> {
        guard byID[patch.id]==patch,(0..<patch.vertexCount).contains(index) else{throw CityTerrainError.invalidPatch}
        return Self.vertex(vertices,patch.offsetBytes+index*12)
    }
    func indexWords(for patch:CityTerrainManifest.Patch)throws->[UInt16] {
        let t=try template(for:patch)
        return (0..<t.indexCount).map{Self.index(indices,t.offsetBytes+2*$0)}
    }
    private static func vertex(_ data:Data,_ offset:Int)->SIMD3<Float> {
        data.withUnsafeBytes { r in
            SIMD3(Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:offset,as:UInt32.self))),
                  Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:offset+4,as:UInt32.self))),
                  Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:offset+8,as:UInt32.self))))
        }
    }
    private static func index(_ data:Data,_ offset:Int)->UInt16 {
        data.withUnsafeBytes{UInt16(littleEndian:$0.loadUnaligned(fromByteOffset:offset,as:UInt16.self))}
    }
    #if canImport(CryptoKit)
    static func decode(manifest:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data)throws->Self {
        try validate(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader){SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
    }
    #endif
    #if HIGHWAY_CITY_TERRAIN_HOST_ONLY
    static func decodeForHost(manifest:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,digest:(Data)throws->String)throws->Self {
        try validate(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader,digest:digest)
    }
    #endif
    private static func validate(manifest bytes:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,digest:(Data)throws->String)throws->Self {
        guard !bytes.isEmpty,bytes.count<=maxManifestBytes,vertices.count==totalVertexBytes,indices.count==totalIndexBytes,
              !vertexShader.isEmpty,vertexShader.count<=maxShaderBytes,!fragmentShader.isEmpty,fragmentShader.count<=maxShaderBytes else{throw CityTerrainError.invalidPayload}
        let m=try JSONDecoder().decode(CityTerrainManifest.self,from:bytes)
        guard m.schema==1,m.cityVersion==4,m.sourceRevision==CityTileGrid.sourceRevision,m.sourceTree==CityTileGrid.sourceTree,m.threeRevision=="187",
              m.units=="metres",m.axes=="right-handed +x east +y up +z south",m.vertexLayout=="float32-le xyz local-xz displaced-y",m.indexLayout=="uint16-le triangle-list" else{throw CityTerrainError.invalidSource}
        guard m.vertexBytes==vertices.count,m.indexBytes==indices.count,try digest(vertices)==m.vertexSHA256,try digest(indices)==m.indexSHA256 else{throw CityTerrainError.invalidPayload}
        let material=m.material
        guard material.id=="city.paving.stock",material.insideDefine=="INSIDE_ROAD=1",material.outerDefine=="none",material.colorPipeline=="procedural fragment sRGBTransferEOTF, no vertex RGB",
              try digest(vertexShader)==material.vertexShaderSHA256,try digest(fragmentShader)==material.fragmentShaderSHA256,
              material.sourceFiles.keys.sorted()==["src/asphalt.js","src/city/air.js","src/city/atlas.js","src/city/grid.js","src/city/ink.js","src/city/ocean.js","src/city/paving.js","src/city/pockets.js","src/city/surface-tiles.js","src/city/trails.js"],
              material.textures.map(\.id)==["heightField","bendField","gardens","rough","cityInk","tideMap"] else{throw CityTerrainError.invalidMaterial}
        let dimensions=[(720,720),(720,1),(96,96),(512,512),(1024,1024),(192,192)]
        func hashValid(_ text:String)->Bool {text.utf8.count==64 && text.utf8.allSatisfy{(48...57).contains($0)||(97...102).contains($0)}}
        guard material.sourceFiles.values.allSatisfy(hashValid),Set(material.unqualified)==["late scene brush stamps","desktop/PC shader","water/pools","other City meshes","native Metal material"] else{throw CityTerrainError.invalidMaterial}
        for (i,t) in material.textures.enumerated() {
            let size=dimensions[i]
            let filter=i<2 ? "nearest":"linear",mips=i>=3
            guard t.width==size.0,t.height==size.1,t.byteCount==size.0*size.1*4,hashValid(t.sha256),t.format==(i<2 ? "r32float-le":"rgba8-linear"),t.wrap=="repeat",t.mag==filter,t.min==(mips ? "linear-mipmap-linear":filter),t.mipmaps==mips,!t.role.isEmpty else{throw CityTerrainError.invalidMaterial}
        }
        let expectedTemplates=[CityTerrainManifest.Template(id:"flat",offsetBytes:0,indexCount:6),.init(id:"full",offsetBytes:12,indexCount:2400)]
        guard m.templates==expectedTemplates,m.patches.count==16 else{throw CityTerrainError.invalidTopology}
        let templateMap=Dictionary(uniqueKeysWithValues:m.templates.map{($0.id,$0)})
        var patchMap=[Int:CityTerrainManifest.Patch](),ownerMap=[Int:[CityTerrainManifest.Patch]](),heightMaps=[Int:[Int:UInt32]](),vo=0
        for (i,p) in m.patches.enumerated() {
            let cx=Double(-90+60*(i%4)),cz=Double(30+60*(i/4)),id=(Int(cz+1050)/60)*36+Int(cx+1050)/60,owner=try CityTileGrid.owner(cx,cz)
            let flat=i%4==1,finish=abs(cx)<104 && abs(cz)<104
            guard p.id==id,p.key=="city.terrain.v4.patch.\(id)",p.owner==owner,p.centerX==cx,p.centerZ==cz,p.topology==(flat ? "flat":"full"),p.vertexCount==(flat ? 4:441),p.offsetBytes==vo,p.districtFinish==finish,p.low.isFinite,p.high.isFinite,p.low<=p.high,
                  CityTileGrid.scopeIDs.contains(owner),vo+p.vertexCount*12<=vertices.count,patchMap[p.id]==nil else{throw CityTerrainError.invalidPatch}
            var heights=[Int:UInt32](),positions=[SIMD3<Float>](),lo=Float.infinity,hi = -Float.infinity
            for j in 0..<p.vertexCount {
                let q=vertex(vertices,vo+j*12)
                guard q.x.isFinite,q.y.isFinite,q.z.isFinite,(-30...30).contains(q.x),(-30...30).contains(q.z),(-100...200).contains(q.y),q.x.rounded()==q.x,q.z.rounded()==q.z else{throw CityTerrainError.invalidPayload}
                let x=Int(q.x)+30,z=Int(q.z)+30
                guard x%3==0,z%3==0,!flat || ([0,60].contains(x)&&[0,60].contains(z)),heights.updateValue(q.y.bitPattern,forKey:(z/3)*21+x/3)==nil else{throw CityTerrainError.invalidTopology}
                lo=min(lo,q.y);hi=max(hi,q.y);positions.append(q)
            }
            guard Double(lo)==p.low,Double(hi)==p.high,!flat || lo==hi else{throw CityTerrainError.invalidTopology}
            let t=templateMap[p.topology]!
            var area:Float=0,faces=Set<Int>()
            let step=flat ? 60:3,cells=60/step
            for j in stride(from:0,to:t.indexCount,by:3) {
                let ids=(0..<3).map{Int(index(indices,t.offsetBytes+(j+$0)*2))}
                guard ids.allSatisfy({positions.indices.contains($0)}),Set(ids).count==3 else{throw CityTerrainError.invalidTopology}
                let a=positions[ids[0]],b=positions[ids[1]],c=positions[ids[2]],projected=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z)
                guard projected==(flat ? 3600:9) else{throw CityTerrainError.invalidTopology}
                let xs=[Int(a.x)+30,Int(b.x)+30,Int(c.x)+30],zs=[Int(a.z)+30,Int(b.z)+30,Int(c.z)+30]
                let minX=xs.min()!,minZ=zs.min()!,maxX=xs.max()!,maxZ=zs.max()!
                guard maxX-minX==step,maxZ-minZ==step else{throw CityTerrainError.invalidTopology}
                let corners=Set(zip(xs,zs).map{($0.0-minX)/step+2*(($0.1-minZ)/step)})
                // The original patch anti-diagonal is bottom-left to
                // top-right. Each cell has its two unique faces exactly once.
                guard corners==[0,1,2] || corners==[1,2,3],
                      faces.insert(2*(minZ/step*cells+minX/step)+(corners.contains(0) ? 0:1)).inserted else{throw CityTerrainError.invalidTopology}
                area+=projected*0.5
            }
            guard area==3600,faces.count==2*cells*cells else{throw CityTerrainError.invalidTopology}
            // Flat original patch is a quad: its continuous boundary has
            // the same constant sample at every 3m neighbour intersection.
            if flat {heights=Dictionary(uniqueKeysWithValues:(0..<441).map{($0,lo.bitPattern)})}
            guard heights.count==441 else{throw CityTerrainError.invalidTopology}
            patchMap[p.id]=p;ownerMap[owner,default:[]].append(p);heightMaps[id]=heights;vo+=p.vertexCount*12
        }
        guard vo==vertices.count,ownerMap.keys.sorted()==CityTileGrid.scopeIDs,ownerMap.values.allSatisfy({$0.count==4}) else{throw CityTerrainError.invalidPatch}
        for (id,a) in heightMaps {
            if let b=heightMaps[id+1] {for j in 0..<21 {guard a[j*21+20]==b[j*21]else{throw CityTerrainError.invalidSeam}}}
            if let b=heightMaps[id+36] {for i in 0..<21 {guard a[20*21+i]==b[i]else{throw CityTerrainError.invalidSeam}}}
        }
        return .init(manifest:m,vertices:vertices,indices:indices,sourceVertexShader:vertexShader,sourceFragmentShader:fragmentShader,byID:patchMap,byOwner:ownerMap,byTopology:templateMap)
    }

    /// Independent equality proof only: the original renderer and base
    /// terrain sampled the same authored height field. Does not license the
    /// render mesh as floorAt or authorize an old window for submission.
    func verifySharedHeights(window:CityTileWindow)throws {
        for owner in window.tileIDs {
            let tile=try window.tile(owner),(x,z)=CityTileGrid.origin(owner)
            for patch in try patches(owner:owner) {
                let row=Int((patch.centerZ-30-z)/3),col=Int((patch.centerX-30-x)/3)
                if patch.topology=="flat" {
                    let y=try vertex(patch:patch,index:0).y.bitPattern
                    for j in 0...20 {for i in 0...20 {guard try tile.heightWord(i:col+i,j:row+j)==y else{throw CityTerrainError.invalidSeam}}}
                }else {
                    for i in 0..<patch.vertexCount {
                        let v=try vertex(patch:patch,index:i)
                        guard try tile.heightWord(i:col+Int(v.x+30)/3,j:row+Int(v.z+30)/3)==v.y.bitPattern else{throw CityTerrainError.invalidSeam}
                    }
                }
            }
        }
    }
}
