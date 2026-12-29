import Foundation

private enum Bad:Error,CustomStringConvertible {case label(String);var description:String{switch self{case let .label(s):return s}}}
private func insist(_ yes:Bool,_ what:String)throws {if !yes{throw Bad.label(what)}}
private struct SourceState:Decodable {
    let label:String,width,height:Int,eye,view,projection,glClip,modelView:[Double]
    let uniform:[[Float]]
    func columns(_ words:[Double])->[SIMD4<Double>] {(0..<4).map{i in .init(Array(words[i*4..<(i+1)*4]))}}
    var sky:[SIMD4<Float>]{uniform.map{.init($0)}}
}
private struct OriginalProbe:Decodable{
    struct Probe:Decodable{let state:Int,ray,linear:[Float]}
    let renderer:String,probes:[Probe]
}

/// Independent CPU fixed-LOD0 witness of every active clear-Eco source sky
/// fragment branch. It is not the MSL program or a runtime fallback.
private struct Reference {
    let rough:Data
    func sample(_ p:SIMD2<Float>)->Float{
        let x=p.x*512-0.5,y=p.y*512-0.5,i=Int(floor(x)),j=Int(floor(y)),fx=x-Float(i),fy=y-Float(j)
        func wrap(_ n:Int)->Int{(n%512+512)%512}
        func c(_ i:Int,_ j:Int)->Float{Float(rough[(wrap(j)*512+wrap(i))*4+2])/255}
        return blend(blend(c(i,j),c(i+1,j),fx),blend(c(i,j+1),c(i+1,j+1),fx),fy)
    }
    func blend(_ a:Float,_ b:Float,_ t:Float)->Float{a+(b-a)*t}
    func mix(_ a:SIMD3<Float>,_ b:SIMD3<Float>,_ t:Float)->SIMD3<Float>{a+(b-a)*t}
    func clamp(_ x:Float)->Float{max(0,min(1,x))}
    func smooth(_ a:Float,_ b:Float,_ x:Float)->Float{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
    func dot(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->Float{a.x*b.x+a.y*b.y+a.z*b.z}
    func normal(_ v:SIMD3<Float>)->SIMD3<Float>{v/sqrt(dot(v,v))}
    func fract(_ x:Float)->Float{x-floor(x)}
    func star(_ uv:SIMD2<Float>)->Float{
        let h=SIMD2(floor(uv.x),floor(uv.y)),n=fract(52.982*fract(h.x*0.06711056+h.y*0.00583715))
        if n<=0.986{return 0}
        let a=fract(uv.x)-0.5,b=fract(uv.y)-0.5,l=sqrt(a*a+b*b)
        return smooth(0.986,1,n)*(1-smooth(0.012,0.205,l))
    }
    func linear(_ x:Float)->Float{x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)}
    func rgb(_ v:SIMD4<Float>)->SIMD3<Float>{.init(v.x,v.y,v.z)}
    func color(_ direction:SIMD3<Float>,_ u:[SIMD4<Float>])->SIMD4<Float>{
        let ray=normal(direction),t=u[4].x,deep=u[4].z,twilight=u[5].x,h=max(0,ray.y)
        let haze=rgb(u[2]),zenith=rgb(u[1]),accent=rgb(u[3]),uv=SIMD2(ray.x,ray.z)/(1.1+h)
        let n0=sample(0.36*uv+SIMD2(0.001*t,0)),n1=sample(0.92*uv+SIMD2(0.0017*t,0)),clouds=n0+0.5*n1
        if u[0].y>24 && ray.y<=(-0.075) && deep<=0.001{return .init(linear(haze.x),linear(haze.y),linear(haze.z),1)}
        var col=mix(haze,zenith,smooth(0.005,0.51,h))
        let glow=pow(max(0,1-1.59*abs(0.25-h+clouds*0.07)),4)
        col+=mix(.init(0.14,0.028,0.102),.init(0.04,0.17,0.22),deep)*(clouds-0.44)*glow
        if h>0.035 {
            let stars=star(uv*230)+0.41*star(uv*345)
            if stars>0{col+=SIMD3<Float>(0.79,0.88,1)*stars*(0.61+0.28*cos(t*1.3+ray.x*900))*smooth(0.035,0.31,h)}
        }
        let axis=normal(.init(-0.171,0.19,-1)),delta=ray-axis,r=sqrt(dot(delta,delta))
        // Original mobile Eco PC canopy is identically disabled.
        if deep<1 {
            let outer=0.32*exp(-5*r)+0.52*exp(-20*abs(r-0.175))
            col+=SIMD3<Float>(1,0.24,0.17)*outer*(1-deep)
            if r<0.177 {
                let disk=1-smooth(0.175,0.177,r),sunY=(ray.y-axis.y)*2.87+0.5
                let cut=blend(0.54,-0.05,smooth(0,0.56,sunY)),bars=smooth(cut-0.026,cut+0.026,fract(sunY*12))
                let sun=mix(.init(1,0.017,0.38),.init(1,0.968,0.45),smooth(0.05,0.94,sunY))
                col=mix(col,sun,disk*bars*(1-deep))
            }
        }
        if deep>0.001{
            let phase=atan2(ray.y-axis.y,ray.x-axis.x)
            let a=sample(.init(phase*0.158,0.6*r-0.024*t)),b=sample(.init(-phase*0.32,0.94*r-0.017*t))
            let rim=abs(r-0.166+0.004*sin(phase*13+t)+0.008*(a-0.6)),corona=mix(.init(0.07,0.55,0.98),.init(0.13,1,0.94),a)
            var halo=corona*(0.97*exp(-rim*20)+(0.32+0.55*b)*exp(-rim*6))
            halo+=SIMD3<Float>(0.89,1,1)*(0.44*exp(-rim*91)+1.24*exp(-rim*370))
            halo+=SIMD3<Float>(0.27,0.65,0.99)*smooth(0.59,0.83,b+a*0.17)*exp(-rim*4)
            var voidSky=mix(col,.init(0.012,0.019,0.084),1-smooth(0.081,0.18,r))
            let top=SIMD2(ray.x,ray.z)/(0.08+abs(ray.y))
            let shafts=sample(0.23*uv+0.02*SIMD2(sin(t*0.09),cos(t*0.16)))
            voidSky+=SIMD3<Float>(0.066,0.33,0.41)*pow(max(0,shafts),3)*(0.56+0.44*clouds)
            voidSky+=SIMD3<Float>(0.13,0.5,0.56)*smooth(0.63,0.91,sample(top*0.17+SIMD2(0.006*t,0)))*h
            col=mix(col,voidSky+halo,deep)
        }
        let arc=abs(dot(ray,.init(0.19,1,0.31))-0.205)
        let band=0.38*exp(-arc*77)+0.64*exp(-arc*710)+0.73*exp(-abs(arc-0.014)*650)
        col+=accent*band*(0.25+0.75*twilight)
        if h<0.12{
            let ridge=sin(uv.x*52)*0.011+sin(uv.y*26)*0.026+sin(uv.x*19)*0.038+0.039
            col=mix(col,haze*0.69,smooth(h-0.004,h+0.004,ridge)*0.73)
        }
        col=mix(haze,col,smooth(-0.075,0.055,ray.y))
        // Original weatherHaze, lightning and reef water are identically
        // dormant in the actual sealed stock clear lane.
        return .init(linear(col.x),linear(col.y),linear(col.z),1)
    }
}
@main enum SkyHostChecks {
    static func main(){
        do{try run()}catch{FileHandle.standardError.write(Data(("X33_SKY_HOST_FAIL "+String(describing:error)+"\n").utf8));exit(1)}
    }
    private static func run()throws{
        let a=CommandLine.arguments;guard a.count==3 else{throw Bad.label("source sky fixture and actual WebGL receipt required")}
        let root=URL(fileURLWithPath:a[1])
        func bytes(_ k:String)throws->Data{try Data(contentsOf:root.appendingPathComponent(k))}
        let positions=try bytes("SkyPositions.bin"),indices=try bytes("SkyIndices.bin"),statesBytes=try bytes("SkySourceStates.json")
        let geometry=try CityAdvancedSkyGeometry.load(positions:positions,indices:indices)
        try insist(geometry.positions.count==5940&&geometry.indices.count==4992,"exact original shared sphere")
        try insist(CityArchiveDigest.hex(statesBytes)=="143d2b0c19598bb27dde0a1d486b51a2a3e57a52e16691951fc832e09bf07b22","actual source state seal")
        let states=try JSONDecoder().decode([SourceState].self,from:statesBytes)
        var matrices=0,maximumMatrix=0.0,negative=0
        func invalid(_ reason:CityAdvancedSkyError,_ operation:()throws->Void)throws {
            do{try operation();throw Bad.label("invalid source admitted")}catch let e as CityAdvancedSkyError{try insist(e==reason,"wrong refusal");negative+=1}
        }
        var bad=positions;bad[12]^=1
        try invalid(.invalidGeometry){_=try CityAdvancedSkyGeometry.load(positions:bad,indices:indices)}
        try invalid(.invalidGeometry){_=try CityAdvancedSkyGeometry.load(positions:positions,indices:indices.dropLast())}
        for s in states{
            let v=s.columns(s.view),p=s.columns(s.projection),cl=s.columns(s.glClip)
            func prepare(_ eye:[Double],_ view:[SIMD4<Double>],_ proj:[SIMD4<Double>],_ clip:[SIMD4<Double>],_ source:[SIMD4<Float>])throws->CityAdvancedSkyPacket{
                try CityAdvancedSkyPacket.prepare(view:view,projection:proj,clip:clip,eye:eye,width:s.width,height:s.height,sourceSky:source)
            }
            let packet=try prepare(s.eye,v,p,cl,s.sky),expected=(s.projection+s.modelView).map(Float.init)
            for (got,want) in zip(packet.vertexUniforms.flatMap{[$0.x,$0.y,$0.z,$0.w]},expected){let err=abs(Double(got)-Double(want));maximumMatrix=max(maximumMatrix,err);matrices+=1;try insist(err<1e-6,"source sky modelView/projection")}
            try insist(packet.fragmentUniforms==s.sky,"source sky raw active uniform")
            var u=s.sky;u[7].y=0.2
            try invalid(.invalidSource){_=try prepare(s.eye,v,p,cl,u)}
            u=s.sky;u[5].z=1
            try invalid(.invalidSource){_=try prepare(s.eye,v,p,cl,u)}
            u=s.sky;u[4].w=0.2
            try invalid(.invalidSource){_=try prepare(s.eye,v,p,cl,u)}
            u=s.sky;u[4].z=0.123
            try invalid(.invalidSource){_=try prepare(s.eye,v,p,cl,u)}
            var eye=s.eye;eye[0]+=0.5
            try invalid(.invalidSource){_=try prepare(eye,v,p,cl,s.sky)}
            var badClip=cl;badClip[3].x+=0.1
            try invalid(.invalidSource){_=try prepare(s.eye,v,p,badClip,s.sky)}
            let metal=p.map{SIMD4($0.x,$0.y,($0.z+$0.w)*0.5,$0.w)}
            try invalid(.invalidSource){_=try prepare(s.eye,v,metal,cl,s.sky)}
            let wrongDepth=cl.map{SIMD4($0.x,$0.y,($0.z+$0.w)*0.5,$0.w)}
            try invalid(.invalidSource){_=try prepare(s.eye,v,metal,wrongDepth,s.sky)}
        }
        let rough=try bytes("Rough.bin")
        try insist(CityArchiveDigest.hex(rough)=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3","exact original rough")
        let source=try JSONDecoder().decode(OriginalProbe.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try insist(source.probes.count==330&&source.renderer.contains("SwiftShader"),"actual source WebGL witness")
        let ref=Reference(rough:rough)
        var rgbMax:Float=0,sum=0.0,n=0,worst=""
        for q in source.probes{
            let actual=ref.color(SIMD3(q.ray),states[q.state].sky)
            for i in 0..<4{
                let error=abs(actual[i]-q.linear[i]);sum+=Double(error);n+=1
                if error>rgbMax{rgbMax=error;worst="state \(q.state) ray \(q.ray) actual \(actual[i]) source \(q.linear[i])"}
            }
        }
        try insist(rgbMax<0.00002,"actual original sky fixed LOD0 numeric max \(rgbMax), \(worst)")
        print("X33_SKY_HOST_OK sourceStates=\(states.count) matrixWords=\(matrices) maxMatrixAbs=\(maximumMatrix) linearProbeWords=\(n) maxProbeAbs=\(rgbMax) meanAbs=\(sum/Double(n)) invalidControls=\(negative)")
    }
}
