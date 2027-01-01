import Foundation
private enum Bad:Error,CustomStringConvertible {case label(String);var description:String{switch self{case let .label(s):return s}}}
private func insist(_ yes:Bool,_ what:String)throws {if !yes{throw Bad.label(what)}}
private struct SourceState:Decodable{let label:String,tick,scope,width,height:Int,eye:[Double],uniform:[[Float]];var sky:[SIMD4<Float>]{uniform.map{.init($0)}}}
private struct OriginalProbe:Decodable{struct Probe:Decodable {let state:Int,ray,linear,noReef:[Float],delta:Float};let renderer:String,probes:[Probe],activeCount,activeChanged,dormantCount:Int;let dormantMax,activeMax:Float}
// Independent CPU Float32 source arithmetic, exact included source textures LOD0.
// This is not a Metal shader execution, GPU timing or physical phone proof.
private struct Reference {
    let rough,tide:Data
    func sample(_ p:SIMD2<Float>)->Float{
        let x=p.x*512-0.5,y=p.y*512-0.5,i=Int(floor(x)),j=Int(floor(y)),fx=x-Float(i),fy=y-Float(j)
        func wrap(_ n:Int)->Int{(n%512+512)%512}
        func c(_ i:Int,_ j:Int)->Float{Float(rough[(wrap(j)*512+wrap(i))*4+2])/255}
        return blend(blend(c(i,j),c(i+1,j),fx),blend(c(i,j+1),c(i+1,j+1),fx),fy)
    }
    func sampleTide(_ p:SIMD2<Float>)->SIMD3<Float> {
        let n=192,x=p.x*Float(n)-0.5,y=p.y*Float(n)-0.5,i=Int(floor(x)),j=Int(floor(y)),fx=x-Float(i),fy=y-Float(j)
        func wrap(_ k:Int)->Int{(k%n+n)%n}
        func c(_ a:Int,_ b:Int)->SIMD3<Float>{let i=(wrap(b)*n+wrap(a))*4;return .init(Float(tide[i])/255,Float(tide[i+1])/255,Float(tide[i+2])/255)}
        return mix(mix(c(i,j),c(i+1,j),fx),mix(c(i,j+1),c(i+1,j+1),fx),fy)
    }
    func waterPattern(_ point:SIMD2<Float>,_ t:Float)->SIMD3<Float>{
        let current=SIMD2<Float>(0.007,-0.009)*t,st=point/45
        let move=0.019*SIMD2<Float>(sin(st.y*12.56637+1.23*t),cos(st.x*12.56637+t))
        let wide=sampleTide(SIMD2(point.y,point.x)/30+move-current)
        let fine=sampleTide(st+current+0.041*SIMD2(wide.y,wide.z)-SIMD2(move.y,move.x))
        return fine*(0.73+0.43*wide.y)+wide*0.36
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
    func color(_ direction:SIMD3<Float>,_ u:[SIMD4<Float>],reef:Bool=true)->SIMD4<Float>{
        let ray=normal(direction),t=u[4].x,deep=u[4].z,twilight=u[5].x,h=max(0,ray.y)
        let haze=rgb(u[2]),zenith=rgb(u[1]),accent=rgb(u[3]),uv=SIMD2(ray.x,ray.z)/(1.1+h)
        let n0=sample(0.36*uv+SIMD2(0.001*t,0)),n1=sample(0.92*uv+SIMD2(0.0017*t,0)),clouds=n0+0.5*n1
        if u[0].y>24 && ray.y<=(-0.075) && deep<=0.001 && u[4].w<=0.002{return .init(linear(haze.x),linear(haze.y),linear(haze.z),1)}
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
        // Actual original clear Eco: storm/squall/PC aerial remain zero.
        // Unlike older dry test, genuine reef underside is evaluated.
        if reef && u[4].w>0.002 {
            let lift:Float=1/max(0.067,h+0.021),edge=SIMD2(u[0].x,u[0].z),x=SIMD2(ray.x,ray.z)
            let point=edge+x*(39-min(30,u[0].y))*lift,warp=waterPattern(point*0.64,u[4].y)
            let swell=sample(point*0.003+SIMD2<Float>(0.01,-0.007)*u[4].y)
            let membrane=pow(clamp(0.7*warp.y+0.36*swell+0.45*warp.x),2),through=smooth(0.04,0.77,h)
            var water=mix(.init(0.015,0.092,0.225),.init(0.11,0.52,0.71),through)
            water+=SIMD3<Float>(0.05,0.46,0.44)*(0.53*swell+0.65*membrane)
            water+=SIMD3<Float>(0.23,0.71,0.87)*membrane*through
            let aperture=1-smooth(0.067,0.18,r),tideDepth=u[4].w*smooth(0.045,0.32,h)*(1-0.78*aperture)
            col=mix(col,water*SIMD3<Float>(0.67,0.69,0.8),tideDepth*0.88)
            col+=u[4].w*SIMD3<Float>(0.12,0.52,0.67)*membrane*through
            col+=u[4].w*SIMD3<Float>(0.1,0.51,0.57)*exp(-17*abs(r-0.175))
        }
        return .init(linear(col.x),linear(col.y),linear(col.z),1)
    }
}
@main enum ReefSkyReference {
 static func main(){do{try run()}catch{FileHandle.standardError.write(Data(("OBSERVED91_REEF_SKY_REFERENCE_FAIL "+String(describing:error)+"\n").utf8));exit(1)}}
 static func run()throws {
    let a=CommandLine.arguments;try insist(a.count==5,"rough and tide asset, actual source states JSON, original WebGL receipt")
    let rough=try Data(contentsOf:URL(fileURLWithPath:a[1])),tide=try Data(contentsOf:URL(fileURLWithPath:a[2]));try insist(rough.count==512*512*4&&tide.count==192*192*4,"actual source texture sizes")
    let states=try JSONDecoder().decode([SourceState].self,from:Data(contentsOf:URL(fileURLWithPath:a[3]))),source=try JSONDecoder().decode(OriginalProbe.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
    try insist(states.count>=2&&source.renderer.contains("SwiftShader")&&source.probes.count==states.count*102&&source.activeCount>0&&source.activeChanged>0,"actual original source fixed ray proof")
    let ref=Reference(rough:rough,tide:tide);var maxError:Float=0,maxMutant:Float=0,sum=0.0,words=0,maxEffect:Float=0,distinct=0,worst="",mutantWorst=""
    for q in source.probes {
        try insist(states.indices.contains(q.state)&&q.ray.count==3&&q.linear.count==4&&q.noReef.count==4,"actual source numeric input shape")
        let s=states[q.state],u=s.sky;try insist(s.scope==91&&s.width==986&&s.height==455&&u.count==8&&u[4].w>0&&u[4].w<=u[4].z&&u[4].z<=1&&u[5].z==0&&u[6] == .zero&&u[7] == .zero,"actual reef stock source values")
        let actual=ref.color(SIMD3(q.ray),u),no=ref.color(SIMD3(q.ray),u,reef:false)
        var delta:Float=0
        for i in 0..<4{
            let e=abs(actual[i]-q.linear[i]),m=abs(no[i]-q.noReef[i]);try insist(e.isFinite&&m.isFinite,"finite original numeric results")
            if e>maxError{maxError=e;worst="state \(s.label) tick \(s.tick) ray \(q.ray) channel \(i) actual \(actual[i]) source \(q.linear[i])"};if m>maxMutant{maxMutant=m;mutantWorst="state \(s.label) tick \(s.tick) ray \(q.ray) channel \(i)"};sum+=Double(e);words+=1;delta=max(delta,abs(actual[i]-no[i]))
        }
        maxEffect=max(maxEffect,delta);if delta>0.0001{distinct+=1}
        if u[4].w<=0.002{try insist(delta==0,"original reef threshold preserved")}
    }
    print("OBSERVED91_REEF_SKY_REFERENCE_RAW words=\(words) maxAbs=\(maxError) meanAbs=\(sum/Double(words)) sourceMutationMax=\(source.activeMax) cpuMutationMax=\(maxEffect) cpuMutationChanged=\(distinct) noReefMaxAbs=\(maxMutant) worst=\(worst) mutantWorst=\(mutantWorst)")
    try insist(maxError<0.0001&&maxMutant<0.0001,"fixed LOD0 original shader numeric bound \(maxError) \(maxMutant) \(worst)")
    try insist(distinct>0&&maxEffect>0.001,"underwater original term deletion independently discriminated")
    print("OBSERVED91_REEF_SKY_REFERENCE_PASS sourceStates=\(states.count) probes=\(source.probes.count) relativeToActualOriginalGLSL=true noApple=true physicalDevice=false")
 }
}
