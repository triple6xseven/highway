import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
enum WetProbeFailure:Error {case source,layout,numeric,gpu}
struct WetProbeReference {
    struct Input:Decodable {
        let kind:String,input:[Float],frame:Int
        var position:SIMD4<Float>{SIMD4(input[0],input[1],input[2],0)}
        /// Test-only raw GPU ABI, never passed through the production material
        /// type or an actual scene/render admission gate.
        var uniform:[SIMD4<Float>]{
            var v=[SIMD4<Float>](repeating:.zero,count:16)
            v[0]=SIMD4(input[4],input[5],input[6],0)
            v[2]=SIMD4(input[8],input[9],input[10],0)
            v[12]=SIMD4(input[3],0,input[7],input[11])
            v[13]=SIMD4(input[12],660.04,0,0)
            return v
        }
    }
    private struct Fixture:Decodable{let schema,originalCount:Int;let sourceRevision,sourceTree,roughSHA256:String;let probes:[Input]}
    private struct Proof:Decodable{let schema,probes:Int;let probeSHA256,sourceGLSLSHA256,sourceMetalSHA256:String;let reference:[[[Float]]]}
    let probes:[Input],rough:Data,reference:[[[Float]]]
    static func digest(_ d:Data)->String{
        #if canImport(CryptoKit)
        SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()
        #else
        CityArchiveDigest.hex(d)
        #endif
    }
    static func load(probeURL:URL,proofURL:URL,roughURL:URL)throws->Self{
        let p=try Data(contentsOf:probeURL),r=try Data(contentsOf:proofURL),rough=try Data(contentsOf:roughURL)
        guard digest(p)=="0a63f5c3cb7a75fd363dfdf208eb8fa47e8097b8d0b6780bc3fa641928ed8999",
              digest(r)=="31ef259b33c002f4ca013c7c0e565d43d848e721d291b00c00a4d2f88c338489",
              rough.count==512*512*4,digest(rough)=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3" else{throw WetProbeFailure.source}
        let f=try JSONDecoder().decode(Fixture.self,from:p),v=try JSONDecoder().decode(Proof.self,from:r)
        guard f.schema==1,v.schema==1,f.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6",f.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1",
              f.roughSHA256==digest(rough),v.probeSHA256==digest(p),v.sourceGLSLSHA256=="122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d",
              v.sourceMetalSHA256=="a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11",
              f.originalCount==480,f.probes.count==663,v.probes==663,v.reference.count==663,
              f.probes.allSatisfy({$0.input.count==16&&$0.input.allSatisfy(\.isFinite)}),
              v.reference.allSatisfy({$0.count==3&&$0.allSatisfy{$0.count==4&&$0.allSatisfy(\.isFinite)}}) else{throw WetProbeFailure.layout}
        return .init(probes:f.probes,rough:rough,reference:v.reference)
    }
    private func sample(_ u:Float,_ v:Float,_ channel:Int)->Double{
        let x=Double(u)*512-0.5,y=Double(v)*512-0.5,i=Int(floor(x)),j=Int(floor(y)),a=x-floor(x),b=y-floor(y)
        func q(_ dx:Int,_ dz:Int)->Double {
            let row: Int = ((j + dz) % 512 + 512) % 512
            let column: Int = ((i + dx) % 512 + 512) % 512
            let texel: Int = row * 512 + column
            let offset: Int = texel * 4 + channel
            let byte: UInt8 = rough[offset]
            return Double(byte) / 255.0
        }
        return (q(0,0)*(1-a)+q(1,0)*a)*(1-b)+(q(0,1)*(1-a)+q(1,1)*a)*b
    }
    private func smooth(_ a:Double,_ b:Double,_ v:Double)->Double{
        let t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)
    }
    private func mix(_ a:Double,_ b:Double,_ f:Double)->Double{a*(1-f)+b*f}
    private func eotf(_ p:Double)->Double{p<=0.04045 ? p*0.0773993808:pow(p*0.9478672986+0.0521327014,2.4)}
    struct Stats{
        var sampleMax=0.0,arithmeticMax=0.0,positive=0,originalActive=0,originals=0
    }
    /// Independent reference deliberately uses sampled shader n.g/wave
    /// after a separate bounded bilinear check. Hardware RGBA8 filtering
    /// precision can differ, so Mesa pixels cannot be an Apple bit oracle.
    func check(_ actual:[[[Float]]])throws->Stats{
        guard actual.count==probes.count else{throw WetProbeFailure.layout}
        var s=Stats()
        for (i,p) in probes.enumerated(){
            let q=actual[i]
            guard q.count==3,q.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}) else{throw WetProbeFailure.layout}
            let a=p.input,d=a.map(Double.init),x=d[0],y=d[1],z=d[2],clock=d[3],wet=d[7],abyss=d[11],reach=d[12]
            let n=Double(q[0][0]),wave=Double(q[0][1]),glow=pow(max(0,1-abs(n-0.48)*2),3)
            let g0=sample(a[0]/30,a[2]/30,1),w0=sample(a[0]/40+0.001*a[3],a[2]/40+0.007*a[3],2)
            s.sampleMax=max(s.sampleMax,abs(g0-n),abs(w0-wave));guard abs(g0-n)<0.0045,abs(w0-wave)<0.0045 else{throw WetProbeFailure.numeric}
            let active=a[7]>Float(0.15) && a[11]<Float(0.38)
            let shallow=active ? (1-smooth(Double(Float(0.006)),Double(Float(0.38)),abyss))*mix(1,smooth(Double(Float(0.15)),Double(Float(0.24)),wet),smooth(Double(Float(0.006)),Double(Float(0.14)),abyss)):0
            let wavePhase=abs(sin(3.2*wave+0.33*x+0.5*clock)+cos(0.45*z+5*n+0.27*clock))
            let delta=[0.19,0.89,1].map{$0*shallow*wet*wet*(0.25*exp(-6*wavePhase)+0.059*glow)}
            let base=zip([0.096,0.071,0.172],[0.025,0.092,0.146]).map{mix($0,$1,wet)}
            let color=zip(base,delta).map(+),haze=Array(d[8...10])
            let dist=sqrt(pow(x-d[4],2)+pow(y-d[5],2)+pow(z-d[6],2))
            let fog=smooth(reach*0.23,reach*0.91,dist)*0.85+smooth(reach*0.68,reach,dist)*0.15
            var dry=zip(color,haze).map{mix($0,$1,fog)}
            if abyss>=0.001 {
                let depth=1-exp(-0.009*max(dist-5,0))
                let scatter=zip([0.061,0.48,0.61],haze).map{$0+0.31*$1}
                let tinted=zip(color,[0.21,0.76,0.92]).map{$0*mix(1,$1,depth)}
                let water=zip(tinted,zip(scatter,haze)).map{mix($0,mix($1.0,$1.1,smooth(59,199,dist)),depth)}
                dry=zip(dry,water).map{mix($0,$1,abyss)}
            }
            let expected=[[n,wave,glow,active ? 1:0],delta+[shallow],dry.map(eotf)+[1]]
            guard q[0][3]==(active ? 1:0),active || q[1]==[0,0,0,0] else{throw WetProbeFailure.numeric}
            for (u,v) in zip(expected,q){for (b,c) in zip(u,v){
                let err=abs(b-Double(c));s.arithmeticMax=max(s.arithmeticMax,err)
                guard err<0.00005 else{print("Probe \(i) arithmetic residual \(err)");throw WetProbeFailure.numeric}
            }}
            if p.kind=="original"{s.originals+=1;if active{s.originalActive+=1};if q[1][2]>0{s.positive+=1}}
        }
        guard s.originals==480,s.originalActive==384,s.positive==384 else{throw WetProbeFailure.numeric}
        return s
    }
}
