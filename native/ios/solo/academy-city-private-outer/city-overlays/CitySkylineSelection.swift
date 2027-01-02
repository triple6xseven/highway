import Foundation

/// Numeric inspection only, never current-frame/encoder authority. The
/// production adapter builds this from the actual accepted X32 source.
struct CitySkylineQuery:Equatable {
    static let sourceReach=292.0+172.0*0.08
    static let sourceHorizon=Swift.min(680,643.0+213.0*0.08)
    let eye:SIMD3<Double>
    let planes:[[Double]]
    let reach,horizon:Double
    func validate()throws {
        guard eye.x.isFinite,eye.y.isFinite,eye.z.isFinite,abs(eye.x)<=1e7,abs(eye.z)<=1e7,abs(eye.y)<=1e5,
              reach==Self.sourceReach,horizon==Self.sourceHorizon,planes.count==6 else{throw CitySkylineError.invalidQuery}
        for p in planes {
            guard p.count==4,p.allSatisfy({$0.isFinite&&abs($0)<=1e8}),abs(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]-1)<=1e-8 else{throw CitySkylineError.invalidQuery}
        }
    }
}
/// Exact source distantCity queue/visibility filter. Uses canonical original
/// placement order and original unshrunk AABBs; Float32 visual instance
/// scale/position only after Double CPU visibility tests. No physical bounds.
@MainActor final class CitySkylineSelector {
    private let sources:[CitySkylineSourceRecord]
    private var lastCell:SIMD3<Double>?
    private var queue=[Int]()
    private(set) var queueRebuilds=0
    init(resource:CitySkylineVisualResources){sources=resource.sources;queue.reserveCapacity(sources.count)}
    func select(_ query:CitySkylineQuery)throws->[CitySkylineInstance] {
        try query.validate()
        let eye=query.eye,pitch=CityTileGrid.block*0.5
        // Math.round for negative ties, not Swift away-from-zero rounding.
        let x=floor(eye.x/pitch+0.5)*pitch,z=floor(eye.z/pitch+0.5)*pitch,limit=ceil(query.horizon/40)*40
        let cell=SIMD3(x,z,limit)
        if lastCell != cell {
            lastCell=cell;queue.removeAll(keepingCapacity:true);queueRebuilds &+= 1
            for i in sources.indices {
                let b=sources[i],dx=CityTileGrid.wrap(x-b.x),dz=CityTileGrid.wrap(z-b.z),margin=limit+pitch*sqrt(0.5)+b.radius
                if dx*dx+dz*dz<=margin*margin{queue.append(i)}
            }
        }
        let nearBand=query.reach*0.55-0.05,farBand=query.horizon+0.05,inner=nearBand*nearBand,outer=farBand*farBand
        var result=[CitySkylineInstance]();result.reserveCapacity(queue.count)
        for i in queue {
            let b=sources[i],dx=CityTileGrid.wrap(b.x-eye.x),dz=CityTileGrid.wrap(b.z-eye.z)
            let wx=eye.x+dx,wz=eye.z+dz
            // Exact original Three r187 Frustum.intersectsBox maximum
            // support-point test. The complete (unshrunk) source footprint
            // encloses the render LOD, including its fade band.
            let mn=SIMD3(wx-b.halfX,b.y,wz-b.halfZ),mx=SIMD3(wx+b.halfX,b.top,wz+b.halfZ)
            var visible=true
            for p in query.planes {
                let px=p[0]>0 ? mx.x:mn.x,py=p[1]>0 ? mx.y:mn.y,pz=p[2]>0 ? mx.z:mn.z
                if p[0]*px+p[1]*py+p[2]*pz+p[3]<0{visible=false;break}
            }
            if !visible{continue}
            let ax=abs(dx),az=abs(dz),nearX=max(0,ax-b.halfX),nearZ=max(0,az-b.halfZ)
            if nearX*nearX+nearZ*nearZ>outer{continue}
            let farX=ax+b.halfX,farY=max(eye.y-b.y,b.top-eye.y),farZ=az+b.halfZ
            if farX*farX+farY*farY+farZ*farZ<inner{continue}
            result.append(b.instance)
        }
        return result
    }
}

/// Validated numeric packet that binds the exact original camera matrices,
/// planes and stock clear source material. Does not mint render authority.
struct CitySkylineDrawPacket {
    let uniforms:[SIMD4<Float>]
    let width,height:Int
    private init(uniforms:[SIMD4<Float>],width:Int,height:Int){self.uniforms=uniforms;self.width=width;self.height=height}
    static func prepare(query:CitySkylineQuery,view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],
                        material:[SIMD4<Float>],width:Int,height:Int)throws->Self {
        try make(query:query,view:view,projection:projection,clip:clip,material:material,width:width,height:height,expectedFOV:Double(width)/Double(height)<1 ? 64:53)
    }
    static func prepareAsterion(view v:CityAdvancedChaseProjection,input:CityTerrainVisualInput,material:CityStockTerrainUniforms)throws->Self {
        #if HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE
        #if HIGHWAY_CITY_CLOSE_CHASE_SOURCE
        let close=v.drivingMode == .stockReducedCloseNoOptics
        guard close || v.drivingMode == .stockReducedNoOptics else{throw CitySkylineError.invalidQuery}
        let fov=Double(input.width)/Double(input.height)<1 ? 64:(close ? 53:NativeRideChaseProfile.cityCommon.verticalFOV)
        #else
        let fov=Double(input.width)/Double(input.height)<1 ? 64:NativeRideChaseProfile.cityCommon.verticalFOV
        #endif
        #else
        let fov=Double(input.width)/Double(input.height)<1 ? 64.0:53.0
        #endif
        guard v.fov==fov,v.aspect==Double(input.width)/Double(input.height) else{throw CitySkylineError.invalidQuery}
        return try make(query:.init(eye:v.eye,planes:v.planes,reach:input.reach,horizon:660.04),view:v.view,projection:v.glProjection,clip:v.glClip,material:material.vectors,width:input.width,height:input.height,expectedFOV:fov)
    }
    private static func make(query:CitySkylineQuery,view:[SIMD4<Double>],projection:[SIMD4<Double>],clip:[SIMD4<Double>],
                        material:[SIMD4<Float>],width:Int,height:Int,expectedFOV:Double)throws->Self {
        try query.validate()
        guard (128...4096).contains(width),(128...4096).contains(height),(0.4...2.6).contains(Double(width)/Double(height)),
              view.count==4,projection.count==4,clip.count==4,
              (view+projection+clip).allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<=1e8}}),
              material.count==16,material.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}})else{throw CitySkylineError.invalidMaterial}
        let eye=query.eye,m=material
        guard m[0]==SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),0),
              (1...3).allSatisfy({i in m[i].w==0&&(0..<3).allSatisfy{(0...1).contains(m[i][$0])}}),
              m[10] == .zero,m[11] == .zero,m[13].x==Float(query.reach),m[13].y==Float(query.horizon),m[13].w==0 else{throw CitySkylineError.invalidMaterial}
        func multiply(_ a:[SIMD4<Double>],_ x:SIMD4<Double>)->SIMD4<Double>{a[0]*x.x+a[1]*x.y+a[2]*x.z+a[3]*x.w}
        let origin=multiply(view,.init(eye.x,eye.y,eye.z,1))
        guard abs(origin.x)<1e-7,abs(origin.y)<1e-7,abs(origin.z)<1e-7,abs(origin.w-1)<1e-12 else{throw CitySkylineError.invalidQuery}
        let aspect=Double(width)/Double(height),near=0.23,far=915.0,fov=expectedFOV
        let t=near*tan((Double.pi/180)*0.5*fov),h=2*t,w=aspect*h
        let sourceProjection:[SIMD4<Double>]=[.init(2*near/w,0,0,0),.init(0,2*near/h,0,0),.init(0,0,-(far+near)/(far-near),-1),.init(0,0,-2*far*near/(far-near),0)]
        guard zip(projection,sourceProjection).allSatisfy({v,w in (0..<4).allSatisfy{abs(v[$0]-w[$0])<=1e-12*max(1,abs(w[$0]))}})else{throw CitySkylineError.invalidQuery}
        let expected=view.map{multiply(projection,$0)}
        guard zip(expected,clip).allSatisfy({v,w in (0..<4).allSatisfy{abs(v[$0]-w[$0])<=32*Double.ulpOfOne*max(1,abs(w[$0]))}})else{throw CitySkylineError.invalidQuery}
        let axes:[(Int,Double)]=[(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        for (i,pair) in axes.enumerated(){
            let raw=clip.map{$0.w+pair.1*$0[pair.0]},mag=sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
            guard mag.isFinite,mag>0 else{throw CitySkylineError.invalidQuery}
            let inv=1/mag
            for j in 0..<4{let q=query.planes[i][j];guard abs(raw[j]*inv-q)<=32*Double.ulpOfOne*max(1,abs(q))else{throw CitySkylineError.invalidQuery}}
        }
        let columns=(projection+view).map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        let uniforms=columns+[m[0],m[1],m[2],m[3],SIMD4(m[13].x,m[13].y,m[10].z,Float(height))]
        return .init(uniforms:uniforms,width:width,height:height)
    }
}
