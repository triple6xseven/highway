import Foundation

/// Pure numeric source-only staging. No renderer, drawable or admission.
///
/// The existing 144B prefix is unchanged, and the extra 16B is the exact
/// original tideTime/submerged/abyss/0. Shader only reads tideTime and abyss
/// on the original active reef branch. Use a single already authenticated
/// City tideMap texture at slot 0 (192x192 RGBA8 UNORM, eight mip levels).
struct CityParkedReefUniformWords {
    enum Invalid:Error,Equatable {case source}
    static let uniformBytes=160,tideTextureSlot=0,tideWidth=192,tideHeight=192,tideMipLevels=8
    static let tideSHA256="50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06"
    let vectors:[SIMD4<Float>]
    private init(vectors:[SIMD4<Float>]){self.vectors=vectors}

    /// Numeric math only, deliberately cannot grant a render receipt.
    static func pack(clip:[SIMD4<Float>],material m:[SIMD4<Float>],width:Int,height:Int)throws->Self {
        func finite(_ v:SIMD4<Float>)->Bool{(0..<4).allSatisfy{v[$0].isFinite}}
        func unit(_ f:Float)->Bool{f.isFinite&&(0...1).contains(f)}
        guard clip.count==4,(128...4096).contains(width),(128...4096).contains(height),
              clip.allSatisfy({v in finite(v)&&(0..<4).allSatisfy{abs(v[$0])<=1e8}}),
              m.count==16,m.allSatisfy(finite),m[0].w==0,(0..<3).allSatisfy({abs(m[0][$0])<=1e7}),
              (1...3).allSatisfy({i in m[i].w==0&&(0..<3).allSatisfy{unit(m[i][$0])}}),
              m[10] == .zero,m[11] == .zero,
              (0...1_000_000).contains(m[12].x),(0...1_000_000).contains(m[12].y),
              unit(m[12].z),unit(m[12].w),m[12].w<=m[12].z,
              m[13].x==305.76,m[13].y==660.04,unit(m[13].z),m[13].w==0,m[14]==SIMD4(0,0,0,38),m[15] == .zero
        else{throw Invalid.source}
        let prefix=clip+[m[0],m[1],m[2],m[3],SIMD4(m[12].x,m[13].x,m[13].y,Float(height))]
        let words=prefix+[SIMD4(m[12].y,m[12].z,m[12].w,0)]
        guard words.count==10,MemoryLayout<SIMD4<Float>>.stride==16,words.count*MemoryLayout<SIMD4<Float>>.stride==uniformBytes
        else{throw Invalid.source}
        return .init(vectors:words)
    }
}
