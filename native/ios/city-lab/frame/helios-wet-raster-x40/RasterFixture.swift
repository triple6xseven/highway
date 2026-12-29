import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
enum X40RasterError:Error {case source,layout,selection,numeric,gpu,parity}
struct X40RasterFixture {
    struct Frame:Decodable {
        struct Bin:Decodable {
            struct Row:Decodable {let id:Int,x,z:Float}
            let bin:Int,rows:[Row]
        }
        struct Source:Decodable {
            struct Probe:Decodable{let x,y:Int;let depth:Float;let a,b:[Float]}
            let covered,changed,outer:Int;let maxDelta,minDepth:Float
            let colorSHA,controlSHA,depthSHA:String;let probes:[Probe]
        }
        let frame,h,w,height:Int,x,z:Double,eye,clip,view,projection:[Double],terrain:[[Int]],raw:[[Float]],bins:[Bin],expectedCalls,expectedTriangles:Int,source:Source
        var clipColumns:[SIMD4<Double>] {
            stride(from:0,to:16,by:4).map{SIMD4(clip[$0],clip[$0+1],clip[$0+2],clip[$0+3])}
        }
        var active:Bool {raw[12][2]>Float(0.15)}
        var material:[SIMD4<Float>]{raw.map{SIMD4($0[0],$0[1],$0[2],$0[3])}}
        var input:CityTerrainVisualInput{
            let c=clipColumns
            func r(_ i:Int)->SIMD4<Double>{SIMD4(c[0][i],c[1][i],c[2][i],c[3][i])}
            let x=r(0),y=r(1),z=r(2),w=r(3)
            let planes=[w-x,w+x,w+y,w-y,w-z,w+z].map{q in
                let l=(q.x*q.x+q.y*q.y+q.z*q.z).squareRoot();return (0..<4).map{q[$0]/l}
            }
            return CityTerrainVisualInput(x:self.x,z:self.z,eye:eye,planes:planes,reach:305.76,width:self.w,height:height,tick:frame)
        }
    }
    private struct Wire:Decodable {
        let schema:Int,pin,tree,viewSHA256,materialSHA256:String,frames:[Frame]
    }
    let frames:[Frame]
    static func digest(_ d:Data)->String{
        #if canImport(CryptoKit)
        SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()
        #else
        CityArchiveDigest.hex(d)
        #endif
    }
    static let sourceSHA="22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c"
    static func load(_ file:URL)throws->Self{
        let d=try Data(contentsOf:file)
        guard d.count==5_719_117,digest(d)==sourceSHA else{throw X40RasterError.source}
        let s=try JSONDecoder().decode(Wire.self,from:d)
        guard s.schema==1,s.pin=="9c9b6057e748332cb172de3b7a96a4158debb9c6",s.tree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1",
              s.viewSHA256=="3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a",
              s.materialSHA256=="199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6",
              s.frames.map(\.frame)==Array(792...831),s.frames.filter(\.active).count==32 else{throw X40RasterError.source}
        for f in s.frames{
            guard f.w==896,f.height==414,(0..<8).contains(f.h),f.eye.count==3,
                  f.clip.count==16,f.view.count==16,f.projection.count==16,(f.clip+f.view+f.projection+f.eye).allSatisfy(\.isFinite),
                  f.raw.count==16,f.raw.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}),
                  f.raw[0]==f.eye.map(Float.init)+[0],f.raw[12][0]==0,f.raw[12][1]==0,f.raw[12][3]==0,
                  f.raw[12][2]>Float(0.122),f.raw[12][2]<Float(0.327),
                  f.raw[10]==[0,0,0,0],f.raw[11]==[0,0,0,0],f.raw[13]==[305.76,660.04,f.raw[13][2],0],
                  f.bins.map(\.bin)==Array(0..<8),f.terrain==f.bins.flatMap({b in b.rows.map{[b.bin,$0.id]}}),
                  f.expectedCalls==f.bins.filter({!$0.rows.isEmpty}).count,f.expectedCalls>0,f.expectedTriangles>0,
                  f.source.covered>40_000,f.source.covered<f.w*f.height,f.source.changed<=f.source.covered,
                  f.active ? f.source.changed>1000&&f.source.maxDelta>0 : f.source.changed==0&&f.source.colorSHA==f.source.controlSHA else{throw X40RasterError.layout}
            for p in f.source.probes{
                guard (0..<f.w).contains(p.x),(0..<f.height).contains(p.y),p.depth.isFinite,p.depth>0,p.depth<0.999,
                      p.a.count==4,p.b.count==4,p.a[3]==1,p.b[3]==1,(p.a+p.b).allSatisfy({$0.isFinite&&$0>=0}) else{throw X40RasterError.layout}
            }
            // Revalidate the actual source projection×view bytes separately.
            for c in 0..<4{for r in 0..<4{
                var x=0.0;for i in 0..<4{x+=f.projection[i*4+r]*f.view[c*4+i]}
                guard abs(x-f.clip[c*4+r])<1e-10 else{throw X40RasterError.numeric}
            }}
        }
        return .init(frames:s.frames)
    }
    /// Actual native resource selection must produce the exact original
    /// bin order and source Float32 periodic world-origin words.
    static func selection(_ f:Frame,resource:CityTerrainVisualResource)throws->[CityTerrainVisualBin]{
        let bins=try resource.selection.select(f.input)
        guard bins.count==8,resource.templates.count==4 else{throw X40RasterError.selection}
        var calls=0,tris=0
        for (i,pair) in zip(bins,f.bins).enumerated(){
            let (a,b)=pair
            guard a.index==b.bin,a.rows.count==b.rows.count else{throw X40RasterError.selection}
            for (p,q) in zip(a.rows,b.rows){
                guard p.patch==q.id,p.worldXWord==q.x.bitPattern,p.worldZWord==q.z.bitPattern else{throw X40RasterError.selection}
            }
            if !a.rows.isEmpty{calls+=1;tris+=a.rows.count*resource.templates[i%4].indexCount/3}
        }
        guard calls==f.expectedCalls,tris==f.expectedTriangles else{throw X40RasterError.selection}
        return bins
    }
}
