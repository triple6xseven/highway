import Foundation

/// Structural admission for source-window testing ONLY. Deliberately does
/// not carry a CityStockTerrainUniforms/live camera/epoch or encode/present.
struct CityHeliosFacadeHostPlan {
    struct Row:Equatable {
        let mesh:CityHeliosFacadeSupplement.MeshRange
        let start,count:Int,inner:Bool,offsetX,offsetZ:Double,runs:[Range<Int>],clipZ:Double
        var omitted:Int {count-runs.reduce(0,{$0+$1.count})}
    }
    let rows:[Row]
    init(pack:CityHeliosFacadeSupplement,input:CityTerrainVisualInput,clip:[SIMD4<Double>])throws{
        try CityTerrainVisualContext.validate(input)
        let x=input.x,z=input.z,p=input.eye,reach=input.reach
        guard (-1080..<1080).contains(x),(-1080..<1080).contains(z),
              CityHeliosFacadeSupplement.expandedIDs.contains(Int(floor((x+1080)/120))+18*Int(floor((z+1080)/120))),
              reach==305.76,input.width==896,input.height==414,
              hypot(x-p[0],z-p[2])<=6.14000001,clip.count==4,
              clip.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<1e8}}) else{throw CityHeliosFacadeError.view}
        func row(_ n:Int)->SIMD4<Double>{SIMD4(clip[0][n],clip[1][n],clip[2][n],clip[3][n])}
        let a=row(0),b=row(1),c=row(2),w=row(3),planes=[w-a,w+a,w+b,w-b,w-c,w+c]
        for (i,q) in planes.enumerated(){let l=(q.x*q.x+q.y*q.y+q.z*q.z).squareRoot();guard l.isFinite,l>0,(0..<4).allSatisfy({abs(q[$0]/l-input.planes[i][$0])<=1e-8*max(1,abs(input.planes[i][$0]))}) else{throw CityHeliosFacadeError.view}}
        let m=pack.base.manifest,r=Int(ceil((reach+m.margin)/120+0.5)),end=min(r+1,18-r),cx=Int(floor((x+1080)/120)),cz=Int(floor((z+1080)/120)),limit=reach*reach
        func mod(_ n:Int)->Int{(n%18+18)%18}
        func visible(_ v:[Double],_ j:Int,_ tx:Double,_ tz:Double,_ pad:Double,_ radial:Bool)->Bool{
            let x0=v[j]-pad+tx,y0=v[j+1]-pad,z0=v[j+2]-pad+tz,x1=v[j+3]+pad+tx,y1=v[j+4]+pad,z1=v[j+5]+pad+tz
            if radial{let dx=max(0,x0-p[0],p[0]-x1),dy=max(0,y0-p[1],p[1]-y1),dz=max(0,z0-p[2],p[2]-z1);if dx*dx+dy*dy+dz*dz>=limit{return false}}
            for q in input.planes{if q[0]*(q[0]>0 ? x1:x0)+q[1]*(q[1]>0 ? y1:y0)+q[2]*(q[2]>0 ? z1:z0)+q[3]<0{return false}};return true
        }
        var result=[Row]()
        for j in -r..<end{for i in -r..<end{
            let id=mod(cz+j)*18+mod(cx+i),t=m.rows[id],s=t.sphere,b=t.bounds
            let tx=2160*floor((x-t.x)/2160+0.5),tz=2160*floor((z-t.z)/2160+0.5),dx=tx+s[0]-x,dz=tz+s[2]-z,range=reach+s[3]+13
            guard dx*dx+dz*dz<range*range,visible(b,0,tx,tz,0,false) else{continue}
            var first=0,last=t.window.count-6;while first<=last && !visible(t.window,first,tx,tz,0.035,true){first+=6};while first<=last && !visible(t.window,last,tx,tz,0.035,true){last-=6};if first>last{continue}
            let start=first/6*192,stop=min(t.indices,(last/6+1)*192)
            let (geometry,runs)=try pack.selection(id:id,indices:start..<stop)
            let wx=max(b[3]+tx-p[0],p[0]-b[0]-tx),wy=max(b[4]-p[1],p[1]-b[1]),wz=max(b[5]+tz-p[2],p[2]-b[2]-tz),innerReach=reach*0.88*0.76-0.05,inner=wx*wx+wy*wy+wz*wz<innerReach*innerReach
            let depth=clip[0].z*(s[0]+tx)+clip[1].z*s[1]+clip[2].z*(s[2]+tz)+clip[3].z
            result.append(.init(mesh:geometry,start:start,count:stop-start,inner:inner,offsetX:tx,offsetZ:tz,runs:runs,clipZ:depth))
        }}
        rows=result
    }
}
