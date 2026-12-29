import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum CityBuildingsVisualError:Error,Equatable {case source, layout, unsupported, missingTile(Int), stale, gpu}

/// Authenticated original TileWriter mesh stream + source visual-only window
/// metadata. No physics/collider authority and no new procedural geometry.
struct CityBuildingsVisualPack {
    struct Texture:Decodable {
        struct Level:Decodable {let width,height,offset,bytes:Int;let sha256:String}
        let id,sha256:String;let width,height,bytes,anisotropy:Int;let levels:[Level]
    }
    struct Tile:Decodable {
        let id,vertices,indices,indexStride:Int;let x,z:Double
        let bounds,sphere,window:[Double];let packed:Bool
        let vertexOffset,indexOffset:Int?;let vertexSHA256,indexSHA256,originalPositionSHA256,originalTintSHA256:String?
        let kinds:[String:Int]?
    }
    struct Manifest:Decodable {
        let schema,three,tileCount,vertexCount,indexCount,geometryBytes,passSignKind,passSignRows:Int
        let sourceRevision,sourceTree,kind,geometrySHA256,sourceVertexSHA256,sourceFragmentSHA256:String
        let reach,horizonRange,margin:Double;let rows:[Tile];let towerIDs:[Int];let textures:[Texture]
    }
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6",sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let manifestSHA256="a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7"
    static let geometrySHA256="57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585"
    let manifest:Manifest,geometry:Data,sourceVertex:Data,sourceFragment:Data
    let stores:Data,passes:Data
    /// Original contiguous triangle runs without unqualified breakable arch
    /// and shelter matrix tags. Raw geometry/source windows remain exact.
    fileprivate let staticRuns:[[Range<Int>]]
    private init(manifest:Manifest,geometry:Data,sourceVertex:Data,sourceFragment:Data,stores:Data,passes:Data,staticRuns:[[Range<Int>]]){self.manifest=manifest;self.geometry=geometry;self.sourceVertex=sourceVertex;self.sourceFragment=sourceFragment;self.stores=stores;self.passes=passes;self.staticRuns=staticRuns}
    private static func digest(_ d:Data)->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()
        #else
        return CityArchiveDigest.hex(d)
        #endif
    }
    private static func read(_ root:URL,_ name:String,_ count:Int,_ sha:String)throws->Data {
        let u=root.appendingPathComponent(name).standardizedFileURL
        guard u.resolvingSymlinksInPath()==u,let r=try? u.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),r.isRegularFile==true,r.fileSize==count else{throw CityBuildingsVisualError.layout}
        let d=try Data(contentsOf:u);guard d.count==count,digest(d)==sha else{throw CityBuildingsVisualError.source};return d
    }
    static func supportedKind(_ kind:Int)->Bool{(0...23).contains(kind)||kind==32||(40...56).contains(kind)}
    static func load(root:URL)throws->Self {
        let root=root.standardizedFileURL
        guard root.isFileURL,root.resolvingSymlinksInPath()==root else{throw CityBuildingsVisualError.layout}
        let raw=try read(root,"buildings.v1.json",998240,manifestSHA256),m=try JSONDecoder().decode(Manifest.self,from:raw)
        guard m.schema==1,m.three==187,m.sourceRevision==sourceRevision,m.sourceTree==sourceTree,m.kind=="city.buildings.stock.actual.tile-window",m.geometrySHA256==geometrySHA256,m.geometryBytes==4063636,m.tileCount==100,m.vertexCount==191515,m.indexCount==499698,m.rows.count==324,m.margin==201.8648985768478,m.reach==305.76,m.horizonRange==660.04,m.passSignRows==17,m.passSignKind==40,m.towerIDs.count==79,Set(m.towerIDs).count==79,m.textures.map(\.id)==["stores","passes","adverts"],m.textures[2].sha256==CityStreetAdvertAtlas.atlasSHA256 else{throw CityBuildingsVisualError.source}
        let geometry=try read(root,"BuildingTiles.native.bin",m.geometryBytes,m.geometrySHA256)
        let sourceVertex=try read(root,"facade.vertex.glsl",960,m.sourceVertexSHA256),sourceFragment=try read(root,"facade.fragment.glsl",16924,m.sourceFragmentSHA256)
        let stores=try read(root,"stores.rgba8",5592404,m.textures[0].sha256),passes=try read(root,"passes.rgba8",2228212,m.textures[1].sha256)
        for (t,payload) in zip(m.textures,[stores,passes,Data()]) {
            var end=0;guard t.width>0,t.height>0,t.levels.count>0,t.anisotropy>=1,t.anisotropy<=2 else{throw CityBuildingsVisualError.layout}
            for (i,l) in t.levels.enumerated(){guard l.width==max(1,t.width>>i),l.height==max(1,t.height>>i),l.bytes==l.width*l.height*4,l.offset==end else{throw CityBuildingsVisualError.layout};end+=l.bytes;if !payload.isEmpty{guard end<=payload.count,digest(payload.subdata(in:l.offset..<end))==l.sha256 else{throw CityBuildingsVisualError.source}}}
            guard end==t.bytes,t.levels.last?.width==1,t.levels.last?.height==1 else{throw CityBuildingsVisualError.layout}
        }
        var cursor=0,totalV=0,totalI=0,packed=0,runs=[[Range<Int>]]();runs.reserveCapacity(324)
        try geometry.withUnsafeBytes { bytes in
            for (i,t) in m.rows.enumerated(){
                guard t.id==i,t.x==Double(i%18*120-1020),t.z==Double(i/18*120-1020),t.vertices>0,t.vertices<=1_000_000,t.indices>0,t.indices%3==0,[2,4].contains(t.indexStride),t.bounds.count==6,t.sphere.count==4,t.window.count==6*((t.indices+191)/192),(t.bounds+t.sphere+t.window).allSatisfy({$0.isFinite&&abs($0)<10_000}),t.sphere[3]>0,(0..<3).allSatisfy({t.bounds[$0]<=t.bounds[$0+3]}) else{throw CityBuildingsVisualError.layout}
                for j in stride(from:0,to:t.window.count,by:6){guard (0..<3).allSatisfy({t.window[j+$0]<=t.window[j+$0+3]}) else{throw CityBuildingsVisualError.layout}}
                guard t.packed else{runs.append([]);continue}
                guard let vo=t.vertexOffset,let io=t.indexOffset,let vs=t.vertexSHA256,let ix=t.indexSHA256,let sourceKinds=t.kinds,vo==cursor,io==vo+16*t.vertices,io+t.indexStride*t.indices<=geometry.count else{throw CityBuildingsVisualError.layout}
                let stop=io+t.indexStride*t.indices;guard digest(geometry.subdata(in:vo..<io))==vs,digest(geometry.subdata(in:io..<stop))==ix else{throw CityBuildingsVisualError.source}
                var rowRuns=[Range<Int>](),first:Int?,kinds=[String:Int]()
                func index(_ j:Int)->Int{let o=io+j*t.indexStride;return t.indexStride==2 ? Int(UInt16(littleEndian:bytes.loadUnaligned(fromByteOffset:o,as:UInt16.self))):Int(UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:o,as:UInt32.self)))}
                for j in stride(from:0,to:t.indices,by:3){let a=index(j),b=index(j+1),c=index(j+2);guard a<t.vertices,b<t.vertices,c<t.vertices else{throw CityBuildingsVisualError.layout};let k=Int(bytes[vo+16*a+15]);guard Int(bytes[vo+16*b+15])==k,Int(bytes[vo+16*c+15])==k else{throw CityBuildingsVisualError.layout};kinds[String(k),default:0]+=3
                    if supportedKind(k){if first==nil{first=j}}else{guard (160...183).contains(k)||(200...227).contains(k) else{throw CityBuildingsVisualError.unsupported};if let f=first{rowRuns.append(f..<j);first=nil}}
                }
                if let f=first{rowRuns.append(f..<t.indices)};guard kinds==sourceKinds else{throw CityBuildingsVisualError.source};runs.append(rowRuns);cursor=(stop+3) & ~3;guard cursor<=geometry.count,(stop..<cursor).allSatisfy({bytes[$0]==0}) else{throw CityBuildingsVisualError.layout};totalI+=t.indices;totalV+=t.vertices;packed+=1
            }
        }
        guard cursor==geometry.count,totalI==m.indexCount,totalV==m.vertexCount,packed==m.tileCount else{throw CityBuildingsVisualError.layout}
        return .init(manifest:m,geometry:geometry,sourceVertex:sourceVertex,sourceFragment:sourceFragment,stores:stores,passes:passes,staticRuns:runs)
    }
}

/// Read-only original visual selection. This is not a new camera receipt or
/// authorization to present. The caller must pass the same accepted X32
/// candidate and retain its acceptance gate across prepare/encode.
struct CityBuildingsDrawPlan {
    struct Row:Equatable {
        let id:Int;let inner:Bool;let start,count:Int;let offsetX,offsetZ:Double
        let runs:[Range<Int>];let clipZ:Double
        var renderOrder:Int{inner ? 0:1}
        var omitted:Int{count-runs.reduce(0,{$0+$1.count})}
    }
    let rows:[Row],ordered:[Row],clip:[SIMD4<Float>],uniform:CityStockTerrainUniforms,input:CityTerrainVisualInput
    let packIdentity:String
    var omittedIndices:Int{rows.reduce(0,{$0+$1.omitted})}
    var drawCalls:Int{rows.reduce(0,{$0+$1.runs.count})}
    init(pack:CityBuildingsVisualPack,input:CityTerrainVisualInput,glClipColumns clip:[SIMD4<Double>],material:CityStockTerrainUniforms)throws {
        try CityTerrainVisualContext.validate(input)
        guard input.x >= -120,input.x<120,input.z>=0,input.z<240,input.reach==305.76,clip.count==4,clip.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<1e8}}) else{throw CityBuildingsVisualError.unsupported}
        let checked=try CityStockTerrainUniforms.clearHeliosFourTileChase(material.vectors.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:input.x,sourceZ:input.z)
        guard checked.vectors==material.vectors,material.vectors[0]==SIMD4(Float(input.eye[0]),Float(input.eye[1]),Float(input.eye[2]),0) else{throw CityBuildingsVisualError.stale}
        func row(_ n:Int)->SIMD4<Double>{SIMD4(clip[0][n],clip[1][n],clip[2][n],clip[3][n])}
        let x=row(0),y=row(1),z=row(2),w=row(3),planes=[w-x,w+x,w+y,w-y,w-z,w+z]
        for (i,q) in planes.enumerated(){let l=(q.x*q.x+q.y*q.y+q.z*q.z).squareRoot();guard l.isFinite,l>0,(0..<4).allSatisfy({abs(q[$0]/l-input.planes[i][$0])<=1e-8*max(1,abs(input.planes[i][$0]))}) else{throw CityBuildingsVisualError.stale}}
        self.input=input;self.uniform=material;self.clip=clip.map{SIMD4<Float>($0)};self.packIdentity=CityBuildingsVisualPack.manifestSHA256
        let m=pack.manifest,p=input.eye,r=Int(ceil((input.reach+m.margin)/120+0.5)),end=min(r+1,18-r)
        let cx=Int(floor((input.x+1080)/120)),cz=Int(floor((input.z+1080)/120));func mod(_ n:Int)->Int{(n%18+18)%18}
        let reach=input.reach,limit=reach*reach
        func visible(_ b:[Double],_ j:Int,_ tx:Double,_ tz:Double,_ pad:Double,_ radial:Bool)->Bool {
            let x0=b[j]-pad+tx,y0=b[j+1]-pad,z0=b[j+2]-pad+tz,x1=b[j+3]+pad+tx,y1=b[j+4]+pad,z1=b[j+5]+pad+tz
            if radial{let dx=max(0,x0-p[0],p[0]-x1),dy=max(0,y0-p[1],p[1]-y1),dz=max(0,z0-p[2],p[2]-z1);if dx*dx+dy*dy+dz*dz>=limit{return false}}
            for v in input.planes {if v[0]*(v[0]>0 ? x1:x0)+v[1]*(v[1]>0 ? y1:y0)+v[2]*(v[2]>0 ? z1:z0)+v[3]<0{return false}};return true
        }
        var rows=[Row]()
        for j in -r..<end {for i in -r..<end {let id=mod(cz+j)*18+mod(cx+i),t=m.rows[id],s=t.sphere,b=t.bounds
            let tx=2160*floor((input.x-t.x)/2160+0.5),tz=2160*floor((input.z-t.z)/2160+0.5),dx=tx+s[0]-input.x,dz=tz+s[2]-input.z,range=reach+s[3]+13
            guard dx*dx+dz*dz<range*range,visible(b,0,tx,tz,0,false) else{continue}
            var first=0,last=t.window.count-6;while first<=last && !visible(t.window,first,tx,tz,0.035,true){first+=6};while first<=last && !visible(t.window,last,tx,tz,0.035,true){last-=6};if first>last{continue}
            let start=first/6*192,stop=min(t.indices,(last/6+1)*192)
            guard t.packed else{throw CityBuildingsVisualError.missingTile(id)}
            let wx=max(b[3]+tx-p[0],p[0]-b[0]-tx),wy=max(b[4]-p[1],p[1]-b[1]),wz=max(b[5]+tz-p[2],p[2]-b[2]-tz),innerReach=reach*0.88*0.76-0.05
            let inner=wx*wx+wy*wy+wz*wz<innerReach*innerReach
            let ranges=pack.staticRuns[id].compactMap{v -> Range<Int>? in let a=max(v.lowerBound,start),b=min(v.upperBound,stop);return a<b ? a..<b:nil}
            let depth=clip[0].z*(s[0]+tx)+clip[1].z*s[1]+clip[2].z*(s[2]+tz)+clip[3].z
            rows.append(.init(id:id,inner:inner,start:start,count:stop-start,offsetX:tx,offsetZ:tz,runs:ranges,clipZ:depth))
        }}
        self.rows=rows;ordered=rows.sorted{a,b in if a.inner != b.inner{return a.inner};if a.clipZ != b.clipZ{return a.clipZ<b.clipZ};return a.id<b.id}
    }
}
