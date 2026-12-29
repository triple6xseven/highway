import Foundation

/// Validated numeric staging for the exact stock clear mobile facade subset.
/// Source material clock is visual time, never silently replaced by the
/// physical TrafficPasses clock. The coordinator must bind actual Stage
/// camera/material + same physical-owner identity, not forge a GPU permit.
@MainActor struct CityParkedTrafficPlan {
    let width,height:Int
    let frame:CityParkedTrafficAuthority.Frame
    let vectors:[SIMD4<Float>]
    private let authority:CityParkedTrafficAuthority,run:CityParkedTrafficAuthority.Run,query:CityTrafficVisualQuery
    init(authority:CityParkedTrafficAuthority,run:CityParkedTrafficAuthority.Run,frame:CityParkedTrafficAuthority.Frame,
         query:CityTrafficVisualQuery,glClipColumns:[SIMD4<Double>],material:CityStockTerrainUniforms,width:Int,height:Int)throws {
        guard authority.matchesCurrent(frame,run:run,query:query) else{throw CityParkedTrafficError.stale}
        let m=material.vectors
        // The shader subset is the original stock clear mobile non-PC
        // facade for authored kinds 0/2/7 only. Weather, underwater, desktop
        // surface/shadows, fog banks and other modes are not qualified here.
        guard (128...16384).contains(width),(128...16384).contains(height),m.count==16,
              query.eco,query.quiet,query.reach==292+172*0.08,m[13].x==Float(query.reach),
              m[10] == .zero,m[11] == .zero,m[12].w==0,m[12].x.isFinite,
              m[13].y.isFinite,m[13].y>0,m[12].z<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged else{throw CityParkedTrafficError.material}
        let clip=try CityTerrainContextClip.pack(glClipColumns,planes:query.planes.map{[$0.x,$0.y,$0.z,$0.c]})
        let uniforms=clip+[m[0],m[1],m[2],m[3],SIMD4(m[12].x,m[13].x,m[13].y,Float(height))]
        guard uniforms.count==9,MemoryLayout<SIMD4<Float>>.stride==16,uniforms.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}) else{throw CityParkedTrafficError.material}
        self.width=width;self.height=height;self.frame=frame;vectors=uniforms;self.authority=authority;self.run=run;self.query=query
    }
    func isCurrent()->Bool {authority.matchesCurrent(frame,run:run,query:query)}
}
