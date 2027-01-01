import Foundation

enum CityAdvancedSkyError:Error,Equatable {case invalidGeometry,invalidSource,incompatibleTarget,stale,allocation,uploadIncomplete}

/// Exact original Three r187 SphereGeometry(875,32,14). One shared original
/// mesh, not a screen quad, invented gradient, or widened terrain geometry.
struct CityAdvancedSkyGeometry {
    static let vertexCount=495,indexCount=2496
    static let vertexSHA256="0d91b37d08d9551784bcd8e894b545f3170f4456a4b5036ed7275fb99a0117ab"
    static let indexSHA256="e8fbdc8efee93d554145c26f566b1644aba6eeb2025c670d8e5b0d6cca3865c3"
    let positions,indices:Data
    private init(positions:Data,indices:Data){self.positions=positions;self.indices=indices}
    static func load(positions:Data,indices:Data)throws->Self{
        guard positions.count==vertexCount*12,indices.count==indexCount*2,
              CityArchiveDigest.hex(positions)==vertexSHA256,CityArchiveDigest.hex(indices)==indexSHA256 else{throw CityAdvancedSkyError.invalidGeometry}
        let v:[SIMD3<Double>]=positions.withUnsafeBytes{raw in
            (0..<vertexCount).map { i in
                func word(_ lane:Int)->Double{Double(Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:(i*3+lane)*4,as:UInt32.self))))}
                return SIMD3(word(0),word(1),word(2))
            }
        }
        let idx:[Int]=indices.withUnsafeBytes{raw in (0..<indexCount).map{Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:$0*2,as:UInt16.self)))}}
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double>{.init(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
        guard v.allSatisfy({[$0.x,$0.y,$0.z].allSatisfy(\.isFinite) && abs(sqrt(dot($0,$0))-875)<0.001}),
              idx.allSatisfy(v.indices.contains) else{throw CityAdvancedSkyError.invalidGeometry}
        // All original nondegenerate outward-facing triangle windings.
        for i in stride(from:0,to:idx.count,by:3){
            let a=v[idx[i]],b=v[idx[i+1]],c=v[idx[i+2]]
            guard dot(cross(b-a,c-a),a+b+c)>0 else{throw CityAdvancedSkyError.invalidGeometry}
        }
        return .init(positions:positions,indices:indices)
    }
}

/// Pure numeric source packet used by the typed GPU admission. This value
/// alone cannot authorize an encode or mint X32 camera/material/Stage state.
struct CityAdvancedSkyPacket {
    let vertexUniforms,fragmentUniforms:[SIMD4<Float>]
    let width,height:Int
    private init(vertexUniforms:[SIMD4<Float>],fragmentUniforms:[SIMD4<Float>],width:Int,height:Int){
        self.vertexUniforms=vertexUniforms;self.fragmentUniforms=fragmentUniforms;self.width=width;self.height=height
    }
    static func prepare(view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],
                        eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>])throws->Self{
        try make(view:view,projection:projection,clip:clip,eye:eye,width:width,height:height,sourceSky:sourceSky,maximumWet:0.122)
    }
    static func prepareAsterion(_ p:CityAsterionScenePacket)throws->Self {
        let v=p.source.camera.view,m=p.material.vectors,i=p.input
        let sky:[SIMD4<Float>]=[m[0],m[1],m[2],m[3],m[12],.init(m[13].z,0,0,0),m[10],m[11]]
        return try make(view:v.view,projection:v.glProjection,clip:v.glClip,eye:i.eye,width:i.width,height:i.height,sourceSky:sky,maximumWet:1)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Separate source-only qualification. `f` is the actual current
    /// privately minted Stage frame from withObserved91ReefSource. No raw
    /// palette argument, no drawable, no full scene/CorePacket, no old48
    /// scope widening and no permit to use this packet after the wrapper.
    @MainActor static func prepareObserved91ReefSource(_ f:CityAsterionSourceFrame)throws->Self {
        let c=f.camera,t=c.terrainInput,p=f.palette.words,s=f.sourceReadout.snapshot,b=s.pose.body
        let m=try CityStockTerrainUniforms.observed91ReefSourceCandidate(f).vectors
        guard f.observed91ReefSourceQualified,!f.productionAvailable,m.count==16,p.count==16,
              s==c.pose.pose.snapshot,t.tick==s.ticks,t.x==b.x,t.z==b.z,t.reach==305.76,
              f.palette.owner==(try CityTileGrid.owner(b.x,b.z)),f.sourceReadout.physicsTileIDs.contains(f.palette.owner),
              t.eye==[c.view.eye.x,c.view.eye.y,c.view.eye.z],
              m[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0),
              m[1]==SIMD4(p[0],p[1],p[2],0),m[2]==SIMD4(p[3],p[4],p[5],0),m[3]==SIMD4(p[6],p[7],p[8],0),
              m[12].y==Float(s.pose.time*0.31),m[12].z==p[12],m[12].w==p[13],
              p[13]>0,(0...1).contains(p[13]),(p[13]...1).contains(p[12]),m[13]==SIMD4(305.76,660.04,p[14],0),
              m[10] == .zero,m[11] == .zero,m[14]==SIMD4(0,0,0,38),m[15] == .zero else{throw CityAdvancedSkyError.invalidSource}
        let sky:[SIMD4<Float>]=[m[0],m[1],m[2],m[3],m[12],.init(m[13].z,0,0,0),m[10],m[11]]
        let v=c.view
        return try make(view:v.view,projection:v.glProjection,clip:v.glClip,eye:t.eye,width:t.width,height:t.height,sourceSky:sky,maximumWet:1,maximumAbyss:1)
    }
    #endif
    private static func make(view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],
                        eye:[Double],width:Int,height:Int,sourceSky:[SIMD4<Float>],maximumWet:Float,maximumAbyss:Float=0)throws->Self{
        guard view.count==4,projection.count==4,clip.count==4,eye.count==3,
              (128...4096).contains(width),(128...4096).contains(height),
              eye.allSatisfy({$0.isFinite&&abs($0)<=1e7}),
              (view+projection+clip).allSatisfy({c in (0..<4).allSatisfy{c[$0].isFinite&&abs(c[$0])<=1e8}}),
              sourceSky.count==8,sourceSky.allSatisfy({c in (0..<4).allSatisfy{c[$0].isFinite}}) else{throw CityAdvancedSkyError.invalidSource}
        // The admitted original X32 clear stock Eco lane. All active
        // shader values come from the same material; source magic was
        // declared but never read. Keep 0 for that unused lane. PC aerial,
        // weather, abyss and other qualities are explicitly not admitted.
        guard sourceSky[0]==SIMD4(Float(eye[0]),Float(eye[1]),Float(eye[2]),0),
              (1...3).allSatisfy({i in sourceSky[i].w==0 && (0..<3).allSatisfy{(0...1).contains(sourceSky[i][$0])}}),
              (0...1_000_000).contains(sourceSky[4].x),(0...1_000_000).contains(sourceSky[4].y),
              (0...maximumWet).contains(sourceSky[4].z),(0...maximumAbyss).contains(sourceSky[4].w),
              (0...1).contains(sourceSky[5].x),sourceSky[5].z==0,sourceSky[5].w==0,
              sourceSky[6] == .zero,sourceSky[7] == .zero else{throw CityAdvancedSkyError.invalidSource}
        // Actual original projection shape, not a substitute perspective.
        let aspect=Double(width)/Double(height)
        guard (0.4...2.6).contains(aspect) else{throw CityAdvancedSkyError.invalidSource}
        let near=0.23,far=915.0,fov=aspect<1 ? 64.0:53.0
        let t=near*tan((Double.pi/180)*0.5*fov),h=2*t,w=aspect*h
        let expected:[SIMD4<Double>]=[.init(2*near/w,0,0,0),.init(0,2*near/h,0,0),.init(0,0,-(far+near)/(far-near),-1),.init(0,0,-2*far*near/(far-near),0)]
        func same(_ a:[SIMD4<Double>],_ b:[SIMD4<Double>],_ tolerance:Double)->Bool{
            a.count==b.count&&zip(a,b).allSatisfy{v,w in (0..<4).allSatisfy{abs(v[$0]-w[$0])<=tolerance*max(1,abs(w[$0]))}}
        }
        guard same(projection,expected,1e-12) else{throw CityAdvancedSkyError.invalidSource}
        func multiply(_ matrix:[SIMD4<Double>],_ v:SIMD4<Double>)->SIMD4<Double>{matrix[0]*v.x+matrix[1]*v.y+matrix[2]*v.z+matrix[3]*v.w}
        guard same(view.map{multiply(projection,$0)},clip,1e-12) else{throw CityAdvancedSkyError.invalidSource}
        // Exact source sky.position.copy(camera.position), then Three's
        // modelViewMatrix = view * translation(eye), computed in Double
        // before the original Float32 uniform upload, not a camera-relative
        // normalized quad or a second orientation/projection owner.
        var modelView=view
        modelView[3]=multiply(view,.init(eye[0],eye[1],eye[2],1))
        guard abs(modelView[3].x)<1e-7,abs(modelView[3].y)<1e-7,abs(modelView[3].z)<1e-7,abs(modelView[3].w-1)<1e-12,
              abs(view[0].w)<1e-12,abs(view[1].w)<1e-12,abs(view[2].w)<1e-12,abs(view[3].w-1)<1e-12 else{throw CityAdvancedSkyError.invalidSource}
        // Rigid right-handed actual source orientation; reject a same-size
        // forged scale or distorted rotation before any GPU work.
        let x=SIMD3(view[0].x,view[0].y,view[0].z),y=SIMD3(view[1].x,view[1].y,view[1].z),z=SIMD3(view[2].x,view[2].y,view[2].z)
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        let cross=SIMD3(x.y*y.z-x.z*y.y,x.z*y.x-x.x*y.z,x.x*y.y-x.y*y.x)
        guard [dot(x,x),dot(y,y),dot(z,z),dot(cross,z)].allSatisfy({abs($0-1)<1e-10}),
              [dot(x,y),dot(x,z),dot(y,z)].allSatisfy({abs($0)<1e-10}) else{throw CityAdvancedSkyError.invalidSource}
        let packed=(projection+modelView).map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        return .init(vertexUniforms:packed,fragmentUniforms:sourceSky,width:width,height:height)
    }
}
