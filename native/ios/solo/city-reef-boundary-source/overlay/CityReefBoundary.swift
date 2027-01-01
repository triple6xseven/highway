import Foundation

/// Original City reef pressure-barrier source, independent of collision and
/// p13. This is a visual meniscus only; no wall response or physical topology
/// permission. The mesh is built and authenticated once, never per frame.
enum CityReefBoundaryError:Error {case source,coordinate,scope,uniform,gpu}

struct CityReefBoundaryGeometry {
    static let vertexCount=90,vertexStride=16,indexCount=264
    static let vertexSHA="4a2494924ea77ee6bc392c9659bd41b8f7c458ec50c7b61e878e0f3944f6b959"
    static let indexSHA="d3b251060430c7315fb3924edf5accc95527035d3630a08bda205297f8cbd6e0"
    static let meshSHA="04565a53e10be1a34e96b0dd09cda51440bd79df39a21df6901ec7c2c2e6eb09"
    let vertices,indices:Data
    private init(vertices:Data,indices:Data){self.vertices=vertices;self.indices=indices}
    private static let cached:Self?=try? build()
    static func original()throws->Self {
        guard let mesh=cached else{throw CityReefBoundaryError.source};return mesh
    }
    private static func build()throws->Self {
        // Exact original atlas.reefOutline() quarter order and closure.
        var outline=[SIMD2<Double>]();outline.reserveCapacity(45)
        for q in 0..<4{
            let start=Double(q)*Double.pi/2
            let x=320*(cos(start+Double.pi/4)>0 ? 1.0:-1.0)
            let z=518*(sin(start+Double.pi/4)>0 ? 1.0:-1.0)-840
            for i in 0...10{
                let a=start+Double(i)*Double.pi/20
                outline.append(.init(x+32*cos(a),z+32*sin(a)))
            }
        }
        outline.append(outline[0])
        var station=0.0,words=[UInt32](),elements=[UInt16]()
        words.reserveCapacity(Self.vertexCount*4);elements.reserveCapacity(Self.indexCount)
        for (i,p) in outline.enumerated(){
            if i>0 {
                let v=p-outline[i-1]
                station+=hypot(v.x,v.y)
            }
            // Source Float32BufferAttribute(position/station) interleaved
            // without a single value change; one packed Metal vertex.
            for y in [-1.2,43.0]{
                words.append(Float(p.x).bitPattern.littleEndian)
                words.append(Float(y).bitPattern.littleEndian)
                words.append(Float(p.y).bitPattern.littleEndian)
                words.append(Float(station).bitPattern.littleEndian)
            }
            if i>0 {
                let n=UInt16(i*2)
                for k in [n-2,n,n+1,n-2,n+1,n-1]{elements.append(k.littleEndian)}
            }
        }
        let v=words.withUnsafeBytes{Data($0)},e=elements.withUnsafeBytes{Data($0)}
        guard outline.count==45,v.count==Self.vertexCount*Self.vertexStride,e.count==Self.indexCount*2,
              CityArchiveDigest.hex(v)==vertexSHA,CityArchiveDigest.hex(e)==indexSHA,
              CityArchiveDigest.hex(v+e)==meshSHA else{throw CityReefBoundaryError.source}
        return .init(vertices:v,indices:e)
    }
}

/// Coordinate-only source probe. Origin is an exact image of the periodic
/// reef, NOT the closest outline vertex or a clamped physical owner.
struct CityReefBoundaryPlacement:Equatable {
    let signedDistance:Double
    /// nil means original wall.visible=false. The source retains its old
    /// transform while hidden; there is no draw using that stale transform.
    let origin:SIMD3<Double>?
    var visible:Bool{origin != nil}
    static func source(x:Double,z:Double)throws->Self {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate else{throw CityReefBoundaryError.coordinate}
        let a=abs(CityTileGrid.wrap(x))-352+32
        let b=abs(CityTileGrid.wrap(z+840))-550+32
        let d=hypot(max(a,0),max(b,0))+min(max(a,b),0)-32
        guard d.isFinite else{throw CityReefBoundaryError.coordinate}
        guard abs(d)<182 else{return .init(signedDistance:d,origin:nil)}
        let origin=SIMD3(x-CityTileGrid.wrap(x),0,z-CityTileGrid.wrap(z+840)+840)
        return .init(signedDistance:d,origin:origin)
    }
}

/// 96-byte Float32 ABI: four GL clip columns, eye+tide, periodic wall origin.
/// No dynamic arrays or vertex allocations in this immutable draw value.
struct CityReefBoundaryUniform {
    let clip0,clip1,clip2,clip3:SIMD4<Float>
    let eyeTide,origin:SIMD4<Float>
    static let byteCount=96
    private init(clip:[SIMD4<Float>],eyeTide:SIMD4<Float>,origin:SIMD4<Float>){
        clip0=clip[0];clip1=clip[1];clip2=clip[2];clip3=clip[3]
        self.eyeTide=eyeTide;self.origin=origin
    }
    fileprivate static func make(clip:[SIMD4<Float>],material:[SIMD4<Float>],origin:SIMD3<Double>)throws->Self {
        guard clip.count==4,material.count==16,
              clip.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}),
              material[0].w==0,(0...1_000_000).contains(material[12].y),
              [material[0].x,material[0].y,material[0].z].allSatisfy(\.isFinite),
              origin.x.isFinite,origin.y==0,origin.z.isFinite,
              MemoryLayout<Self>.size==byteCount,MemoryLayout<Self>.stride==byteCount,MemoryLayout<Self>.alignment==16
        else{throw CityReefBoundaryError.uniform}
        return .init(clip:clip,eyeTide:SIMD4(material[0].x,material[0].y,material[0].z,material[12].y),
            origin:SIMD4(Float(origin.x),0,Float(origin.z),0))
    }
    #if HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION
    var wordsForHost:[SIMD4<Float>]{[clip0,clip1,clip2,clip3,eyeTide,origin]}
    #endif
}

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Source-only CPU staging. Must be called under the actual private Stage
/// withObserved91ReefSource; not a draw or presentation admission. A future
/// compositor must own a current product frame before using this layer.
struct CityReefBoundaryDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner:Int
    let placement:CityReefBoundaryPlacement
    let sourceAbyss:Float
    let uniform:CityReefBoundaryUniform?
    let width,height:Int
    static let renderOrder=8
    var drawCalls:Int{uniform==nil ? 0:1}
    var indexCount:Int{uniform==nil ? 0:CityReefBoundaryGeometry.indexCount}
    private init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,placement:CityReefBoundaryPlacement,sourceAbyss:Float,uniform:CityReefBoundaryUniform?,width:Int,height:Int){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.placement=placement
        self.sourceAbyss=sourceAbyss;self.uniform=uniform;self.width=width;self.height=height
    }
    @MainActor static func prepare(_ f:CityAsterionSourceFrame)throws->Self {
        let s=f.sourceReadout,snapshot=s.snapshot,b=snapshot.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
        // Preserve actual source identity/material/camera and source tide
        // timeline. Abyss is never substituted for pressure-wall visibility.
        guard f.observed91ReefSourceQualified,!f.productionAvailable,
              f.population==nil,s.phase == .running,snapshot==c.pose.pose.snapshot,
              i.tick==snapshot.ticks,i.x==b.x,i.z==b.z,
              i.width==c.width,i.height==c.height,i.reach==305.76,
              v.glClip.count==4,v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,
              m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),
              m[12].y==Float(snapshot.pose.time*0.31),
              m[12].z==p[12],m[12].w==p[13],(0...1).contains(p[13]),p[12]>=p[13],
              s.physicsTileIDs.contains(f.palette.owner),f.palette.owner==(try CityTileGrid.owner(b.x,b.z))
        else{throw CityReefBoundaryError.scope}
        let placement=try CityReefBoundaryPlacement.source(x:b.x,z:b.z)
        // Hidden source issues zero draw calls and no uniform/clip packing.
        let uniform:CityReefBoundaryUniform?
        if let origin=placement.origin{
            let clip=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
            uniform=try .make(clip:clip,material:m,origin:origin)
        }else{uniform=nil}
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,placement:placement,sourceAbyss:p[13],uniform:uniform,width:i.width,height:i.height)
    }
}
#endif
